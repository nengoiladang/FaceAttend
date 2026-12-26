import json
import logging
import os
import uuid
from contextlib import closing

import cv2
import numpy as np
from celery import Celery
from celery.signals import worker_ready
from minio import Minio
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, FieldCondition, Filter, MatchValue, PointStruct, VectorParams
from redis import Redis

from app.recognition import InvalidAttendance, finish_registration, record_match
from vision import Rejected, agree, embeddings, prepare_face, verify_sequence
from weights import WEIGHTS, weight

logger = logging.getLogger(__name__)
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
COLLECTION = os.getenv("QDRANT_COLLECTION", "face_embeddings")
PIPELINE = "yunet-arcface-v1"
celery_app = Celery(
    "face_worker",
    broker=os.getenv("CELERY_BROKER_URL", REDIS_URL),
    backend=os.getenv("CELERY_BACKEND_URL", "redis://localhost:6379/1"),
)
celery_app.conf.update(worker_prefetch_multiplier=1, task_ignore_result=True)
events = Redis.from_url(REDIS_URL)
storage = Minio(
    os.getenv("MINIO_ENDPOINT", "localhost:9000"),
    access_key=os.getenv("MINIO_ACCESS_KEY", "admin123"),
    secret_key=os.getenv("MINIO_SECRET_KEY", "admin123"),
    secure=os.getenv("MINIO_SECURE", "false").lower() == "true",
)


@worker_ready.connect
def preload_models(**kwargs):
    try:
        for filename in WEIGHTS:
            weight(filename)
        from deepface import DeepFace
        DeepFace.build_model("ArcFace")
        DeepFace.build_model("Fasnet", task="spoofing")
        logger.info("Face models ready")
    except Exception:
        # Individual jobs retry the load, and must never bypass verification.
        logger.exception("Model warm-up failed")


def vectors():
    return QdrantClient(host=os.getenv("QDRANT_HOST", "localhost"), port=int(os.getenv("QDRANT_PORT", "6333")))


def read_image(path):
    bucket, key = path.removeprefix("minio://").split("/", 1)
    obj = storage.get_object(bucket, key)
    try:
        return cv2.imdecode(np.frombuffer(obj.read(), np.uint8), cv2.IMREAD_COLOR)
    finally:
        obj.close()
        obj.release_conn()


def notify(channel, payload):
    message = json.dumps(payload, ensure_ascii=False)
    with events.pipeline() as pipe:
        pipe.setex(f"result:{payload['jobId']}", 300, message)
        pipe.publish(channel, message)
        pipe.execute()


@celery_app.task(name="process_face_registration")
def process_face_registration(student_id, image_url, job_id, student_code=None, full_name=None):
    event = {"studentId": student_id, "jobId": job_id, "type": "FACE_REGISTRATION_FAILED"}
    try:
        face = prepare_face(read_image(image_url))
        if abs(face.yaw) > 0.17:
            raise Rejected("LOOK_FORWARD")
        vector = embeddings([face])[0].tolist()
        vector_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"face-registration:{student_id}"))
        point = PointStruct(id=vector_id, vector=vector, payload={
            "student_id": student_id, "student_code": student_code, "student_name": full_name,
            "pipeline": PIPELINE, "image_url": image_url,
        })
        with closing(vectors()) as client:
            if not client.collection_exists(COLLECTION):
                client.create_collection(COLLECTION, vectors_config=VectorParams(size=512, distance=Distance.COSINE))
            saved = finish_registration(
                student_id, image_url, vector_id,
                lambda: client.upsert(collection_name=COLLECTION, points=[point], wait=True),
            )
        if saved:
            event.update(type="FACE_REGISTRATION_SUCCESS", vectorId=vector_id)
        else:
            event["error"] = "SUPERSEDED"
    except Exception as exc:
        if not isinstance(exc, Rejected):
            logger.exception("Enrollment failed for job %s", job_id)
        event["error"] = str(exc) if isinstance(exc, Rejected) else "PROCESSING_ERROR"
        finish_registration(student_id, image_url)
    notify(f"face-registration:{job_id}", event)
    return event


def identify(probes, threshold):
    with closing(vectors()) as client:
        if not client.collection_exists(COLLECTION):
            raise Rejected("NO_ENROLLMENT")
        matches = [client.query_points(
            collection_name=COLLECTION, query=vector.tolist(), limit=2, with_payload=True,
            query_filter=Filter(must=[FieldCondition(key="pipeline", match=MatchValue(value=PIPELINE))]),
        ).points for vector in probes]
    return agree(matches, threshold)


@celery_app.task(name="process_attendance_frame")
def process_attendance_frame(paths, class_id, session_id, direction, job_id, settings):
    event = {"type": "RECOGNITION_FAILED", "jobId": job_id, "sessionId": session_id, "classId": class_id}
    keep_first = False
    try:
        probes = verify_sequence([read_image(path) for path in paths], direction)
        best, score = identify(probes, settings["confidenceThreshold"])
        snapshot = f"minio://{paths[0]}" if settings["saveAttendanceSnapshots"] else None
        result = record_match(session_id, class_id, best.payload["student_id"], best.payload["image_url"],
                              score, job_id, snapshot, settings)
        event.update(type="RECOGNITION_SUCCESS", **result)
        keep_first = bool(snapshot) and not result["alreadyCheckedIn"]
    except (Rejected, InvalidAttendance) as exc:
        event["error"] = str(exc)
        keep_first = settings["saveUnknownFaces"] and str(exc) in {"LOW_CONFIDENCE", "AMBIGUOUS", "NO_ENROLLMENT"}
    except Exception:
        logger.exception("Recognition failed for job %s", job_id)
        event["error"] = "PROCESSING_ERROR"
    try:
        notify(f"session:{session_id}", event)
    finally:
        for path in paths[1:] if keep_first else paths:
            try:
                storage.remove_object(*path.split("/", 1))
            except Exception:
                logger.exception("Could not remove temporary frame for job %s", job_id)
    return event
