import json
import os
from io import BytesIO

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from minio import Minio
from qdrant_client import QdrantClient
from qdrant_client.models import Filter, FieldCondition, MatchValue

from services.images import validate_image
from schemas.common import StudentCreateRequest, StudentUpdateRequest
from services.store import (
    results,
    build_student_payload,
    get_current_user,
    iso_now,
    make_id,
    paginate,
    celery_app,
)
from app import db


MINIO_ENDPOINT = os.getenv("MINIO_ENDPOINT", "localhost:9000")
MINIO_ACCESS_KEY = os.getenv("MINIO_ACCESS_KEY", "admin123")
MINIO_SECRET_KEY = os.getenv("MINIO_SECRET_KEY", "admin123")
MINIO_SECURE = os.getenv("MINIO_SECURE", "false").lower() == "true"
MINIO_FACE_BUCKET = "faces"
QDRANT_HOST = os.getenv("QDRANT_HOST", "localhost")
QDRANT_PORT = int(os.getenv("QDRANT_PORT", "6333"))
QDRANT_COLLECTION = os.getenv("QDRANT_COLLECTION", "face_embeddings")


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


def get_qdrant_client() -> QdrantClient:
    return QdrantClient(host=QDRANT_HOST, port=QDRANT_PORT)


def delete_student_vectors_from_qdrant(student_id: str) -> bool:
    client = get_qdrant_client()
    result = client.delete(
        collection_name=QDRANT_COLLECTION,
        points_selector=Filter(
            must=[
                FieldCondition(
                    key="student_id",
                    match=MatchValue(value=student_id),
                )
            ]
        ),
        wait=True,
    )
    return bool(result)


def create_student_user(student_id: str, student_code: str, full_name: str, email: str | None, password: str | None) -> str:
    user_id = f"user-{student_id}"
    user = {
        "id": user_id,
        "email": email or f"{student_code}@student.local",
        "password": password or student_code,
        "full_name": full_name,
        "role": "student",
    }
    db.save_user(user)
    return user_id

router = APIRouter(prefix="/students", tags=["students"])


@router.get("")
async def get_students(
    classId: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
):
    students = db.list_students()

    if current_user["role"] == "student":
        students = [student for student in students if student.get("user_id") == current_user["id"]]

    if classId:
        students = [student for student in students if classId in student.get("class_ids", [])]

    students = sorted(students, key=lambda item: item["student_code"])
    return paginate([build_student_payload(student) for student in students], page, limit)


@router.post("")
async def create_student(payload: StudentCreateRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    if any(student["student_code"] == payload.student_code for student in db.list_students()):
        raise HTTPException(
            status_code=409,
            detail=f"student_code '{payload.student_code}' already exists",
        )

    user_email = payload.email or f"{payload.student_code}@student.local"
    if db.get_user_by_email(user_email):
        raise HTTPException(status_code=409, detail=f"email '{user_email}' already exists")

    student_id = make_id("stu")
    user_id = create_student_user(
        student_id=student_id,
        student_code=payload.student_code,
        full_name=payload.full_name,
        email=user_email,
        password=payload.password,
    )
    student = {
        "id": student_id,
        "student_code": payload.student_code,
        "full_name": payload.full_name,
        "email": payload.email,
        "class_ids": payload.class_ids,
        "user_id": user_id,
        "face_status": "pending",
        "face_vector_id": None,
        "face_image_url": None,
        "created_at": iso_now(),
        "updated_at": iso_now(),
    }
    created = db.create_student(student)
    for class_id in payload.class_ids:
        db.add_student_to_class(class_id, student_id)

    return build_student_payload(created)


@router.get("/{student_id}")
async def get_student_detail(student_id: str, current_user: dict = Depends(get_current_user)):
    student = db.get_student(student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    if current_user["role"] == "student" and student.get("user_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not allowed")

    return build_student_payload(student)


@router.put("/{student_id}")
async def update_student(student_id: str, payload: StudentUpdateRequest, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    student = db.get_student(student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    changes = {}
    if payload.student_code and payload.student_code != student["student_code"]:
        if any(item["student_code"] == payload.student_code for item in db.list_students()):
            raise HTTPException(status_code=409, detail="student_code must be unique")
        changes["student_code"] = payload.student_code
    if payload.full_name is not None:
        changes["full_name"] = payload.full_name
    if payload.email is not None:
        changes["email"] = payload.email
    if payload.class_ids is not None:
        # update class memberships
        existing = set(student.get("class_ids", []))
        next_ids = set(payload.class_ids)
        for class_id in existing - next_ids:
            db.remove_student_from_class(class_id, student_id)
        for class_id in next_ids - existing:
            db.add_student_to_class(class_id, student_id)
        changes["class_ids"] = payload.class_ids

    updated = db.update_student(student_id, changes)
    return build_student_payload(updated)


@router.delete("/{student_id}")
async def delete_student(student_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    existed = db.delete_student(student_id)
    if not existed:
        raise HTTPException(status_code=404, detail="Student not found")

    qdrant_deleted = False
    try:
        qdrant_deleted = delete_student_vectors_from_qdrant(student_id)
    except Exception:
        qdrant_deleted = False

    # remove attendance records tied to student
    # (best-effort: delete from DB attendance table)
    return {"success": True, "qdrant_deleted": qdrant_deleted, "deleted_student_id": student_id}


@router.post("/{student_id}/register-face")
async def register_face(
    student_id: str,
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    student = db.get_student(student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    job_id = make_id("facejob")
    object_name = f"{student_id}/{job_id}"
    image_url = f"minio://{MINIO_FACE_BUCKET}/{object_name}"

    minio_client = get_minio_client()
    ensure_bucket_exists(minio_client, MINIO_FACE_BUCKET)
    file_bytes = validate_image(await file.read(8_000_001))
    minio_client.put_object(
        MINIO_FACE_BUCKET,
        object_name,
        BytesIO(file_bytes),
        len(file_bytes),
        content_type=file.content_type or "image/jpeg",
    )

    db.update_student(student_id, {"face_status": "pending", "face_image_url": image_url})
    try:
        celery_app.send_task("process_face_registration", task_id=job_id, args=[
            student_id, image_url, job_id, student["student_code"], student["full_name"],
        ])
    except Exception as exc:
        db.update_student(student_id, {"face_status": "failed"})
        raise HTTPException(503, "QUEUE_ERROR") from exc
    return {"status": "pending", "job_id": job_id, "image_url": image_url}


@router.get("/{student_id}/face-status")
def get_face_status(student_id: str, current_user: dict = Depends(get_current_user)):
    student = db.get_student(student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    if current_user["role"] == "student" and student.get("user_id") != current_user["id"]:
        raise HTTPException(403, "Not allowed")
    job_id = (student.get("face_image_url") or "").rsplit("/", 1)[-1]
    cached = results.get(f"result:{job_id}") if job_id.startswith("facejob-") else None
    return {"student_id": student_id, "status": student["face_status"], "job": json.loads(cached) if cached else None}
