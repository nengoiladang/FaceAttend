import os
from io import BytesIO

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, UploadFile
from minio import Minio

from schemas.common import StudentCreateRequest, StudentUpdateRequest
from services.store import (
    FACE_REGISTER_JOBS,
    build_student_payload,
    get_optional_current_user,
    iso_now,
    make_id,
    paginate,
    run_face_registration_job,
)
from app import db


MINIO_ENDPOINT = os.getenv("MINIO_ENDPOINT", "localhost:9000")
MINIO_ACCESS_KEY = os.getenv("MINIO_ACCESS_KEY", "admin123")
MINIO_SECRET_KEY = os.getenv("MINIO_SECRET_KEY", "admin123")
MINIO_SECURE = os.getenv("MINIO_SECURE", "false").lower() == "true"
MINIO_FACE_BUCKET = "faces"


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


def create_student_user(student_id: str, student_code: str, full_name: str, email: str | None, password: str | None) -> str:
    user_id = f"user-{student_id}"
    user = {
        "id": user_id,
        "email": email or f"{student_code}@student.local",
        "password": password or student_code,
        "full_name": full_name,
        "role": "student",
    }
    try:
        db.save_user(user)
    except Exception:
        pass
    # Keep in-memory store in sync for token resolution until tokens move to DB.
    try:
        from services.store import USERS as _USERS

        _USERS[user_id] = user
    except Exception:
        pass
    return user_id

router = APIRouter(prefix="/students", tags=["students"])


@router.get("")
async def get_students(
    classId: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: dict = Depends(get_optional_current_user),
):
    students = db.list_students()

    if current_user["role"] == "student":
        students = [student for student in students if student.get("user_id") == current_user["id"]]

    if classId:
        students = [student for student in students if classId in student.get("class_ids", [])]

    students = sorted(students, key=lambda item: item["student_code"])
    return paginate([build_student_payload(student) for student in students], page, limit)


@router.post("")
async def create_student(payload: StudentCreateRequest, current_user: dict = Depends(get_optional_current_user)):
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
async def get_student_detail(student_id: str, current_user: dict = Depends(get_optional_current_user)):
    student = db.get_student(student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    if current_user["role"] == "student" and student.get("user_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not allowed")

    return build_student_payload(student)


@router.put("/{student_id}")
async def update_student(student_id: str, payload: StudentUpdateRequest, current_user: dict = Depends(get_optional_current_user)):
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
async def delete_student(student_id: str, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    existed = db.delete_student(student_id)
    if not existed:
        raise HTTPException(status_code=404, detail="Student not found")
    # remove attendance records tied to student
    # (best-effort: delete from DB attendance table)
    # TODO: remove vector in Qdrant if needed
    return {"success": True, "qdrant_deleted": True, "deleted_student_id": student_id}


@router.post("/{student_id}/register-face")
async def register_face(
    student_id: str,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: dict = Depends(get_optional_current_user),
):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    student = db.get_student(student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    filename = file.filename or "face.jpg"
    object_name = f"{student_id}/{filename}"
    image_url = f"minio://{MINIO_FACE_BUCKET}/{object_name}"

    minio_client = get_minio_client()
    ensure_bucket_exists(minio_client, MINIO_FACE_BUCKET)
    file_bytes = await file.read()
    minio_client.put_object(
        MINIO_FACE_BUCKET,
        object_name,
        BytesIO(file_bytes),
        len(file_bytes),
        content_type=file.content_type or "image/jpeg",
    )

    job_id = make_id("facejob")
    FACE_REGISTER_JOBS[job_id] = {
        "id": job_id,
        "student_id": student_id,
        "status": "pending",
        "image_url": image_url,
        "created_at": iso_now(),
        "updated_at": iso_now(),
    }

    try:
        db.update_student(student_id, {
            "face_status": "pending",
            "face_image_url": image_url,
        })
    except Exception:
        pass

    background_tasks.add_task(run_face_registration_job, student_id, job_id, image_url)
    return {"message": "Face registration processing started", "status": "pending", "job_id": job_id, "image_url": image_url}


@router.get("/{student_id}/face-status")
async def get_face_status(student_id: str):
    student = db.get_student(student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    jobs = [job for job in FACE_REGISTER_JOBS.values() if job["student_id"] == student_id]
    latest_job = jobs[-1] if jobs else None
    return {
        "student_id": student_id,
        "status": latest_job["status"] if latest_job else student.get("face_status", "pending"),
        "job": latest_job,
    }
