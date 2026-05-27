import asyncio
import importlib
import os
import tempfile
import json
from datetime import datetime, timezone
from celery import Celery
from deepface import DeepFace
from minio import Minio
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PointStruct, VectorParams
import uuid
from urllib.error import URLError
from urllib.request import Request, urlopen

redis_async = importlib.import_module("redis.asyncio")
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
REDIS_BROKER_URL = os.getenv("CELERY_BROKER_URL", REDIS_URL)
REDIS_BACKEND_URL = os.getenv("CELERY_BACKEND_URL", "redis://localhost:6379/1")
MINIO_ENDPOINT = os.getenv("MINIO_ENDPOINT", "localhost:9000")
MINIO_ACCESS_KEY = os.getenv("MINIO_ACCESS_KEY", "admin123")
MINIO_SECRET_KEY = os.getenv("MINIO_SECRET_KEY", "admin123")
MINIO_SECURE = os.getenv("MINIO_SECURE", "false").lower() == "true"
MINIO_ATTENDANCE_BUCKET = os.getenv("MINIO_ATTENDANCE_BUCKET", "attendance-frames")
QDRANT_HOST = os.getenv("QDRANT_HOST", "localhost")
QDRANT_PORT = int(os.getenv("QDRANT_PORT", "6333"))
QDRANT_COLLECTION = os.getenv("QDRANT_COLLECTION", "face_embeddings")
BACKEND_API_URL = os.getenv("BACKEND_API_URL", "http://backend:8000")

DEFAULT_RUNTIME_SETTINGS = {
    "confidenceThreshold": 0.75,
    "autoCaptureInterval": 3000,
    "duplicatePrevention": True,
    "recognitionCooldown": 30,
    "saveUnknownFaces": True,
    "saveAttendanceSnapshots": True,
    "maxFacesPerFrame": 1,
}

LAST_RECOGNITION_AT: dict[tuple[str, str], datetime] = {}

# Khởi tạo Celery kết nối với Redis Broker
celery_app = Celery(
    "face_worker",
    broker=REDIS_BROKER_URL,
    backend=REDIS_BACKEND_URL,
)

async def publish_result(session_id: str, payload: dict):
    redis_client = redis_async.from_url(REDIS_URL, decode_responses=True)
    try:
        await redis_client.publish(f"session:{session_id}", json.dumps(payload))
    finally:
        # Close redis client connection
        close = getattr(redis_client, "close", None)
        if close is not None:
            result = close()
            if asyncio.iscoroutine(result):
                await result


async def publish_registration_event(job_id: str, payload: dict):
    redis_client = redis_async.from_url(REDIS_URL, decode_responses=True)
    try:
        await redis_client.publish(f"face-registration:{job_id}", json.dumps(payload))
    finally:
        close = getattr(redis_client, "close", None)
        if close is not None:
            result = close()
            if asyncio.iscoroutine(result):
                await result


def get_minio_client() -> Minio:
    return Minio(
        MINIO_ENDPOINT,
        access_key=MINIO_ACCESS_KEY,
        secret_key=MINIO_SECRET_KEY,
        secure=MINIO_SECURE,
    )


def download_from_minio(path: str) -> str:
    bucket_name, object_name = path.split("/", 1)
    client = get_minio_client()

    if not client.bucket_exists(bucket_name):
        raise FileNotFoundError(f"Bucket '{bucket_name}' not found")

    suffix = os.path.splitext(object_name)[1] or ".jpg"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp_file:
        temp_path = temp_file.name

    client.fget_object(bucket_name, object_name, temp_path)
    return temp_path


def get_qdrant_client() -> QdrantClient:
    return QdrantClient(host=QDRANT_HOST, port=QDRANT_PORT)


def ensure_qdrant_collection(client: QdrantClient) -> None:
    if client.collection_exists(QDRANT_COLLECTION):
        return
    client.create_collection(
        collection_name=QDRANT_COLLECTION,
        vectors_config=VectorParams(size=512, distance=Distance.COSINE),
    )


def _coerce_runtime_settings(payload: dict | None) -> dict:
    settings = {**DEFAULT_RUNTIME_SETTINGS}
    if not isinstance(payload, dict):
        return settings

    for key, default_value in DEFAULT_RUNTIME_SETTINGS.items():
        if key not in payload:
            continue

        value = payload.get(key)
        if isinstance(default_value, bool):
            settings[key] = bool(value)
        elif isinstance(default_value, int):
            try:
                settings[key] = int(value)
            except (TypeError, ValueError):
                settings[key] = default_value
        elif isinstance(default_value, float):
            try:
                settings[key] = float(value)
            except (TypeError, ValueError):
                settings[key] = default_value
        else:
            settings[key] = value

    return settings


def load_runtime_settings() -> dict:
    request = Request(f"{BACKEND_API_URL.rstrip('/')}/settings", headers={"Accept": "application/json"})
    try:
        with urlopen(request, timeout=5) as response:
            payload = json.loads(response.read().decode("utf-8"))
            return _coerce_runtime_settings(payload)
    except (URLError, TimeoutError, ValueError, json.JSONDecodeError, OSError):
        return {**DEFAULT_RUNTIME_SETTINGS}


def extract_embedding(image_path: str) -> list[float]:
    result = DeepFace.represent(
        img_path=image_path,
        model_name="ArcFace",
        enforce_detection=True,
    )
    return result[0]["embedding"]


def extract_embeddings(image_path: str) -> list[dict]:
    result = DeepFace.represent(
        img_path=image_path,
        model_name="ArcFace",
        enforce_detection=True,
    )

    if isinstance(result, dict):
        return [result]
    if isinstance(result, list):
        return result
    return []


def query_qdrant_top_match(client: QdrantClient, embedding: list[float]):
    if hasattr(client, "query_points"):
        method = client.query_points
        try:
            response = method(
                collection_name=QDRANT_COLLECTION,
                query=embedding,
                limit=1,
                with_payload=True,
            )
        except TypeError:
            response = method(
                collection_name=QDRANT_COLLECTION,
                query_vector=embedding,
                limit=1,
                with_payload=True,
            )
    elif hasattr(client, "search"):
        method = client.search
        try:
            response = method(
                collection_name=QDRANT_COLLECTION,
                query_vector=embedding,
                limit=1,
                with_payload=True,
            )
        except TypeError:
            response = method(
                collection_name=QDRANT_COLLECTION,
                query=embedding,
                limit=1,
                with_payload=True,
            )
    else:
        raise AttributeError("QdrantClient does not expose a supported query method")

    if hasattr(response, "points"):
        return response.points
    if hasattr(response, "result"):
        return response.result
    return response


def search_student_by_embedding(embedding: list[float]) -> tuple[str, float, str]:
    client = get_qdrant_client()
    results = query_qdrant_top_match(client, embedding)

    if not results:
        raise ValueError("No matching face found")

    best = results[0]
    payload = best.payload or {}
    student_id = str(payload.get("student_id") or payload.get("id") or "")
    student_name = str(payload.get("student_name") or payload.get("name") or student_id or "Unknown")
    confidence = float(best.score or 0.0)

    if not student_id:
        raise ValueError("Qdrant result missing student_id payload")

    return student_id, confidence, student_name


@celery_app.task(name="process_face_registration")
def process_face_registration(
    student_id: str,
    image_url: str,
    job_id: str | None = None,
    student_code: str | None = None,
    full_name: str | None = None,
):
    local_img_path = None
    try:
        if not image_url or not image_url.startswith("minio://"):
            raise ValueError("Unsupported image_url format")

        path = image_url[len("minio://"):]
        if "/" not in path:
            raise ValueError("Invalid minio image path")

        bucket_name, object_name = path.split("/", 1)
        client = get_minio_client()
        if not client.bucket_exists(bucket_name):
            raise FileNotFoundError(f"Bucket '{bucket_name}' not found")

        suffix = os.path.splitext(object_name)[1] or ".jpg"
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp_file:
            local_img_path = temp_file.name

        client.fget_object(bucket_name, object_name, local_img_path)

        embedding = extract_embedding(local_img_path)
        qdrant_client = get_qdrant_client()
        ensure_qdrant_collection(qdrant_client)

        # Qdrant expects point IDs as unsigned integers or UUID strings.
        # Use a deterministic UUID based on student_id so repeated registrations don't create duplicates.
        vector_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"face-registration:{student_id}"))
        qdrant_client.upsert(
            collection_name=QDRANT_COLLECTION,
            points=[
                PointStruct(
                    id=vector_id,
                    vector=embedding,
                    payload={
                        "student_id": student_id,
                        "student_code": student_code or student_id,
                        "student_name": full_name or student_code or student_id,
                        "source": "face-registration",
                    },
                )
            ],
        )

        logger.info("Face registration success for student=%s vector=%s", student_id, vector_id)
        asyncio.run(
            publish_registration_event(
                job_id or student_id,
                {
                    "type": "FACE_REGISTRATION_SUCCESS",
                    "studentId": student_id,
                    "jobId": job_id,
                    "vectorId": vector_id,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
        )

        return {"status": "success", "student": student_id, "vector_id": vector_id}
    except Exception as e:
        logger.exception("Face registration failed for student=%s: %s", student_id, str(e))
        asyncio.run(
            publish_registration_event(
                job_id or student_id,
                {
                    "type": "FACE_REGISTRATION_FAILED",
                    "studentId": student_id,
                    "jobId": job_id,
                    "error": str(e),
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
        )
        return {"status": "failed", "error": str(e)}
    finally:
        if local_img_path and os.path.exists(local_img_path):
            try:
                os.remove(local_img_path)
            except OSError:
                pass

@celery_app.task(name="process_attendance_frame")
def process_attendance_frame(minio_path: str, class_id: str, session_id: str):
    local_img_path = None
    try:
        settings = load_runtime_settings()
        confidence_threshold = float(settings.get("confidenceThreshold", DEFAULT_RUNTIME_SETTINGS["confidenceThreshold"]))
        recognition_cooldown = max(0, int(settings.get("recognitionCooldown", DEFAULT_RUNTIME_SETTINGS["recognitionCooldown"])))
        max_faces_per_frame = max(1, int(settings.get("maxFacesPerFrame", DEFAULT_RUNTIME_SETTINGS["maxFacesPerFrame"])))
        save_unknown_faces = bool(settings.get("saveUnknownFaces", DEFAULT_RUNTIME_SETTINGS["saveUnknownFaces"]))

        # 1. Kéo file ảnh từ MinIO xuống local tmp
        local_img_path = download_from_minio(minio_path)
        
        # 2. Xử lý DeepFace (Nhận diện) cho tất cả khuôn mặt trong frame
        embeddings = extract_embeddings(local_img_path)
        embeddings = embeddings[:max_faces_per_frame]

        if not embeddings:
            raise ValueError("No face detected in frame")

        recognized_students = []
        for index, face_result in enumerate(embeddings):
            embedding = face_result.get("embedding")
            if not embedding:
                continue

            try:
                student_id, confidence, student_name = search_student_by_embedding(embedding)
            except Exception as face_error:
                logger.warning("Face %s in session=%s could not be recognized: %s", index, session_id, face_error)
                continue

            if confidence < confidence_threshold:
                logger.info(
                    "Face %s in session=%s skipped because confidence=%s is below threshold=%s",
                    index,
                    session_id,
                    confidence,
                    confidence_threshold,
                )
                continue

            cooldown_key = (session_id, student_id)
            now = datetime.now(timezone.utc)
            last_seen = LAST_RECOGNITION_AT.get(cooldown_key)
            if last_seen and (now - last_seen).total_seconds() < recognition_cooldown:
                logger.info(
                    "Face %s in session=%s skipped because student=%s is inside cooldown window",
                    index,
                    session_id,
                    student_id,
                )
                continue

            LAST_RECOGNITION_AT[cooldown_key] = now

            recognized_students.append(
                {
                    "id": student_id,
                    "name": student_name,
                    "confidence": confidence,
                    "faceIndex": index,
                }
            )

            result_payload = {
                "type": "RECOGNITION_SUCCESS",
                "sessionId": session_id,
                "classId": class_id,
                "student": {
                    "id": student_id,
                    "name": student_name,
                },
                "confidence": confidence,
                "faceIndex": index,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }

            logger.info(
                "Attendance recognition success session=%s face=%s student=%s confidence=%s",
                session_id,
                index,
                student_id,
                confidence,
            )
            asyncio.run(publish_result(session_id, result_payload))

        if not recognized_students:
            if save_unknown_faces:
                raise ValueError("No matching face found")
            return {"status": "skipped", "reason": "No matching face found"}

        asyncio.run(
            publish_result(
                session_id,
                {
                    "type": "RECOGNITION_BATCH_SUCCESS",
                    "sessionId": session_id,
                    "classId": class_id,
                    "students": recognized_students,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )
        )

        return {"status": "success", "students": recognized_students}

    except Exception as e:
        logger.exception("Attendance recognition failed for session=%s: %s", session_id, str(e))
        # Publish lỗi về Frontend nếu không nhận diện được ai
        error_payload = {
            "type": "RECOGNITION_FAILED",
            "sessionId": session_id,
            "classId": class_id,
            "error": str(e)
        }
        asyncio.run(publish_result(session_id, error_payload))
        return {"status": "failed", "error": str(e)}
    finally:
        if local_img_path and os.path.exists(local_img_path):
            try:
                os.remove(local_img_path)
            except OSError:
                pass
