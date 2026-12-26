import os
import base64
import hashlib
import json
import logging
import secrets
from io import BytesIO

from services.images import validate_image
from services.settings_store import load_settings
from services.store import celery_app, results
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from minio import Minio

from schemas.common import AttendanceStatusUpdateRequest, ManualAttendanceRequest, RecognizePayload, ChallengePayload
from services.store import build_attendance_payload, get_staff_user, iso_now, make_id, paginate
from app import db

router = APIRouter(prefix="/attendance", tags=["attendance"])

logger = logging.getLogger(__name__)

MINIO_ENDPOINT = os.getenv("MINIO_ENDPOINT", "localhost:9000")
MINIO_ACCESS_KEY = os.getenv("MINIO_ACCESS_KEY", "admin123")
MINIO_SECRET_KEY = os.getenv("MINIO_SECRET_KEY", "admin123")
MINIO_SECURE = os.getenv("MINIO_SECURE", "false").lower() == "true"
MINIO_ATTENDANCE_BUCKET = os.getenv("MINIO_ATTENDANCE_BUCKET", "attendance-frames")


def get_minio_client() -> Minio:
    return Minio(
        MINIO_ENDPOINT,
        access_key=MINIO_ACCESS_KEY,
        secret_key=MINIO_SECRET_KEY,
        secure=MINIO_SECURE,
    )


def ensure_bucket_exists(client: Minio, bucket_name: str) -> None:
    if not client.bucket_exists(bucket_name):
        client.make_bucket(bucket_name)


def validate_session(payload):
    session = db.get_session(payload.session_id)
    if not session or not db.get_class(payload.class_id):
        raise HTTPException(404, "SESSION_NOT_FOUND")
    if session["class_id"] != payload.class_id or session["status"] != "ACTIVE":
        raise HTTPException(409, "SESSION_CLOSED")


def challenge_key(payload, user, challenge_id):
    return f"challenge:{user['id']}:{payload.session_id}:{payload.class_id}:{challenge_id}"


@router.post("/challenge")
def create_challenge(payload: ChallengePayload, current_user: dict = Depends(get_staff_user)):
    validate_session(payload)
    token = secrets.token_urlsafe(24)
    direction = secrets.choice(["left", "right"])
    results.setex(challenge_key(payload, current_user, token), 30, direction)
    return {"challengeId": token, "direction": direction, "expiresIn": 30}


def decode_frame(image):
    if len(image) > 2_000_030:
        raise HTTPException(413, "IMAGE_TOO_LARGE")
    try:
        data = base64.b64decode(image.removeprefix("data:image/jpeg;base64,"), validate=True)
    except ValueError as exc:
        raise HTTPException(422, "INVALID_IMAGE") from exc
    return validate_image(data, webcam=True)


@router.post("/recognize", status_code=status.HTTP_202_ACCEPTED)
def recognize_face_async(payload: RecognizePayload, current_user: dict = Depends(get_staff_user)):
    validate_session(payload)
    direction = results.getdel(challenge_key(payload, current_user, payload.challenge_id))
    if not direction:
        raise HTTPException(409, "INVALID_CHALLENGE")
    frames = [decode_frame(image) for image in payload.images]
    if len(set(frames)) != 3:
        raise HTTPException(422, "TURN_REQUIRED")
    fingerprint = hashlib.sha256(b"".join(frames)).hexdigest()
    if not results.set(f"sequence:{fingerprint}", "1", nx=True, ex=300):
        raise HTTPException(409, "REPLAY")

    job_id = make_id("attjob")
    client = get_minio_client()
    paths = []
    try:
        ensure_bucket_exists(client, MINIO_ATTENDANCE_BUCKET)
        for index, frame in enumerate(frames):
            key = f"{payload.session_id}/{job_id}-{index}.jpg"
            client.put_object(MINIO_ATTENDANCE_BUCKET, key, BytesIO(frame), len(frame), content_type="image/jpeg")
            paths.append(f"{MINIO_ATTENDANCE_BUCKET}/{key}")
        celery_app.send_task("process_attendance_frame", task_id=job_id, args=[
            paths, payload.class_id, payload.session_id, direction, job_id, load_settings(),
        ])
    except Exception as exc:
        logger.exception("Failed to queue %s", job_id)
        for path in paths:
            try:
                client.remove_object(*path.split("/", 1))
            except Exception:
                logger.exception("Could not remove temporary frame")
        raise HTTPException(503, "QUEUE_ERROR") from exc
    return {"job_id": job_id, "status": "queued"}


@router.get("/jobs/{job_id}")
def get_job(job_id: str, current_user: dict = Depends(get_staff_user)):
    payload = results.get(f"result:{job_id}")
    return json.loads(payload) if payload else {"status": "pending"}


@router.get("/history")
async def get_attendance_history(
    classId: str | None = None,
    sessionId: str | None = None,
    date: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: dict = Depends(get_staff_user),
):
    records = db.list_attendance(class_id=classId, session_id=sessionId)
    if date:
        records = [record for record in records if (record.get("recognized_at") or record.get("created_at", "")).startswith(date)]

    records = sorted(records, key=lambda item: item.get("created_at"), reverse=True)
    result = paginate(records, page, limit)
    result["data"] = [build_attendance_payload(record) for record in result["data"]]
    return result


@router.get("/history/student/{student_id}")
async def get_student_attendance_history(student_id: str, current_user: dict = Depends(get_staff_user)):
    if not db.get_student(student_id):
        raise HTTPException(status_code=404, detail="Student not found")

    records = db.list_attendance(student_id=student_id)
    records = sorted(records, key=lambda item: item.get("created_at"), reverse=True)
    return {"data": [build_attendance_payload(record) for record in records], "total": len(records)}


@router.post("/manual")
async def manual_attendance(payload: ManualAttendanceRequest, current_user: dict = Depends(get_staff_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")
    if not db.get_session(payload.session_id):
        raise HTTPException(status_code=404, detail="Session not found")
    if not db.get_student(payload.student_id):
        raise HTTPException(status_code=404, detail="Student not found")

    attendance_id = make_id("att")
    record = {
        "id": attendance_id,
        "session_id": payload.session_id,
        "class_id": db.get_session(payload.session_id)["class_id"],
        "student_id": payload.student_id,
        "status": payload.status,
        "confidence": payload.confidence if payload.confidence is not None else 1.0,
        "image_url": None,
        "recognized_at": iso_now(),
        "created_at": iso_now(),
        "updated_at": iso_now(),
        "marked_by": current_user["id"],
        "note": payload.note,
    }
    db.create_attendance(record)
    return build_attendance_payload(record)


@router.patch("/{attendance_id}/status")
async def update_attendance_status(attendance_id: str, payload: AttendanceStatusUpdateRequest, current_user: dict = Depends(get_staff_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    record = db.get_attendance(attendance_id)
    if not record:
        raise HTTPException(status_code=404, detail="Attendance record not found")

    changes = {"status": payload.status}
    if payload.note is not None:
        changes["note"] = payload.note
    changes["updated_at"] = iso_now()
    updated = db.update_attendance(attendance_id, changes)
    return build_attendance_payload(updated)


@router.get("/export")
async def export_attendance_csv(
    classId: str | None = None,
    date: str | None = None,
    sessionId: str | None = None,
    current_user: dict = Depends(get_staff_user),
):
    records = db.list_attendance(class_id=classId, session_id=sessionId)
    if date:
        records = [record for record in records if (record.get("recognized_at") or record.get("created_at", "")).startswith(date)]

    rows = ["attendance_id,session_id,class_id,student_id,student_code,full_name,status,confidence,recognized_at,note"]
    for record in records:
        rows.append(
            f'{record["id"]},{record["session_id"]},{record["class_id"]},{record["student_id"]},'
            f'{record.get("student_code","")},{record.get("student_name","")},'
            f'{record["status"]},{record.get("confidence", "")},{record.get("recognized_at", "")},{record.get("note", "")}')

    return Response(content="\n".join(rows), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="attendance-export.csv"'})
