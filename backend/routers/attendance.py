import os
import base64
from io import BytesIO

from celery import Celery
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from minio import Minio

from schemas.common import AttendanceStatusUpdateRequest, ManualAttendanceRequest, RecognizePayload
from services.store import build_attendance_payload, get_optional_current_user, iso_now, make_id, paginate
from app import db

router = APIRouter(prefix="/attendance", tags=["attendance"])

celery_app = Celery(
    "face_backend",
    broker=os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0"),
    backend=os.getenv("CELERY_BACKEND_URL", "redis://localhost:6379/1"),
)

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


def decode_base64_image(image_data: str) -> bytes:
    if "," in image_data:
        image_data = image_data.split(",", 1)[1]
    return base64.b64decode(image_data)


@router.post("/recognize", status_code=status.HTTP_202_ACCEPTED)
async def recognize_face_async(payload: RecognizePayload, current_user: dict = Depends(get_optional_current_user)):
    if not db.get_session(payload.session_id):
        raise HTTPException(status_code=404, detail="Session not found")
    if not db.get_class(payload.class_id):
        raise HTTPException(status_code=404, detail="Class not found")

    object_name = f"{payload.session_id}/{payload.class_id}_{make_id('frame')}.jpg"
    minio_client = get_minio_client()
    ensure_bucket_exists(minio_client, MINIO_ATTENDANCE_BUCKET)
    image_bytes = decode_base64_image(payload.image)
    minio_client.put_object(
        MINIO_ATTENDANCE_BUCKET,
        object_name,
        BytesIO(image_bytes),
        len(image_bytes),
        content_type="image/jpeg",
    )
    job_id = make_id("attjob")
    celery_app.send_task(
        "process_attendance_frame",
        args=[f"{MINIO_ATTENDANCE_BUCKET}/{object_name}", payload.class_id, payload.session_id],
    )
    return {"message": "Frame accepted. Processing in background.", "job_id": job_id, "frame_path": f"{MINIO_ATTENDANCE_BUCKET}/{object_name}"}


@router.get("/history")
async def get_attendance_history(
    classId: str | None = None,
    sessionId: str | None = None,
    date: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: dict = Depends(get_optional_current_user),
):
    records = db.list_attendance(class_id=classId, session_id=sessionId)
    if date:
        records = [record for record in records if (record.get("recognized_at") or record.get("created_at", "")).startswith(date)]

    records = sorted(records, key=lambda item: item.get("created_at"), reverse=True)
    return paginate([build_attendance_payload(record) for record in records], page, limit)


@router.get("/history/student/{student_id}")
async def get_student_attendance_history(student_id: str, current_user: dict = Depends(get_optional_current_user)):
    if not db.get_student(student_id):
        raise HTTPException(status_code=404, detail="Student not found")

    records = db.list_attendance(student_id=student_id)
    records = sorted(records, key=lambda item: item.get("created_at"), reverse=True)
    return {"data": [build_attendance_payload(record) for record in records], "total": len(records)}


@router.post("/manual")
async def manual_attendance(payload: ManualAttendanceRequest, current_user: dict = Depends(get_optional_current_user)):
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
async def update_attendance_status(attendance_id: str, payload: AttendanceStatusUpdateRequest, current_user: dict = Depends(get_optional_current_user)):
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
    current_user: dict = Depends(get_optional_current_user),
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
