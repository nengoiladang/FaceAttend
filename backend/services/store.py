from __future__ import annotations

import asyncio
import csv
import io
import json
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import Header, HTTPException, WebSocket, WebSocketException

import redis.asyncio as redis_client
from celery import Celery
from app import db

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
ACCESS_TOKEN_TTL_MINUTES = 60
REFRESH_TOKEN_TTL_DAYS = 7
CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", REDIS_URL)
CELERY_BACKEND_URL = os.getenv("CELERY_BACKEND_URL", "redis://localhost:6379/1")

celery_app = Celery(
    "face_backend",
    broker=CELERY_BROKER_URL,
    backend=CELERY_BACKEND_URL,
)


class ConnectionManager:
    def __init__(self) -> None:
        self.active_connections: dict[str, list[WebSocket]] = {}

    async def connect(self, session_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.setdefault(session_id, []).append(websocket)

    def disconnect(self, session_id: str, websocket: WebSocket) -> None:
        if session_id not in self.active_connections:
            return
        if websocket in self.active_connections[session_id]:
            self.active_connections[session_id].remove(websocket)
        if not self.active_connections[session_id]:
            del self.active_connections[session_id]


ws_manager = ConnectionManager()


USERS: dict[str, dict[str, Any]] = {
    "user-admin": {
        "id": "user-admin",
        "email": "admin@gmail.com",
        "password": "123456",
        "full_name": "Admin User",
        "role": "admin",
    },
    "user-teacher": {
        "id": "user-teacher",
        "email": "teacher@gmail.com",
        "password": "123456",
        "full_name": "Teacher User",
        "role": "teacher",
    },
    "user-student": {
        "id": "user-student",
        "email": "student@gmail.com",
        "password": "123456",
        "full_name": "Student User",
        "role": "student",
    },
}

DEFAULT_DEMO_USERS: dict[str, dict[str, Any]] = {
    "admin@gmail.com": {
        "id": "user-admin",
        "email": "admin@gmail.com",
        "password": "123456",
        "full_name": "Admin User",
        "role": "admin",
        "status": "active",
    },
    "teacher@gmail.com": {
        "id": "user-teacher",
        "email": "teacher@gmail.com",
        "password": "123456",
        "full_name": "Teacher User",
        "role": "teacher",
        "status": "active",
    },
    "student@gmail.com": {
        "id": "user-student",
        "email": "student@gmail.com",
        "password": "123456",
        "full_name": "Student User",
        "role": "student",
        "status": "active",
    },
}

STUDENTS: dict[str, dict[str, Any]] = {
    "stu-001": {
        "id": "stu-001",
        "student_code": "24021811",
        "full_name": "Nguyen Van A",
        "email": "student1@gmail.com",
        "class_ids": ["AI-01"],
        "user_id": "user-student",
        "face_status": "completed",
        "face_vector_id": "vec-stu-001",
        "face_image_url": "/uploads/stu-001.jpg",
        "created_at": None,
        "updated_at": None,
    },
    "stu-002": {
        "id": "stu-002",
        "student_code": "24022265",
        "full_name": "Tran Thi B",
        "email": "student2@gmail.com",
        "class_ids": ["AI-01"],
        "user_id": None,
        "face_status": "pending",
        "face_vector_id": None,
        "face_image_url": None,
        "created_at": None,
        "updated_at": None,
    },
}

CLASSES: dict[str, dict[str, Any]] = {
    "AI-01": {
        "id": "AI-01",
        "name": "AI System Engineering",
        "description": "Lop he thong ky thuat AI",
        "teacher_id": "user-teacher",
        "student_ids": ["stu-001", "stu-002"],
        "created_at": None,
        "updated_at": None,
    }
}

SESSIONS: dict[str, dict[str, Any]] = {
    "SESSION-001": {
        "id": "SESSION-001",
        "session_name": "Week 1 Attendance",
        "class_id": "AI-01",
        "status": "ACTIVE",
        "started_at": None,
        "closed_at": None,
        "created_at": None,
        "updated_at": None,
    },
    "SESSION-002": {
        "id": "SESSION-002",
        "session_name": "Week 2 Attendance",
        "class_id": "AI-01",
        "status": "DRAFT",
        "started_at": None,
        "closed_at": None,
        "created_at": None,
        "updated_at": None,
    },
}

ATTENDANCE_RECORDS: dict[str, dict[str, Any]] = {
    "att-001": {
        "id": "att-001",
        "session_id": "SESSION-001",
        "class_id": "AI-01",
        "student_id": "stu-001",
        "status": "present",
        "confidence": 0.97,
        "image_url": "/uploads/att-001.jpg",
        "recognized_at": None,
        "created_at": None,
        "updated_at": None,
        "marked_by": "system",
        "note": None,
    }
}

FACE_REGISTER_JOBS: dict[str, dict[str, Any]] = {}
ACCESS_TOKENS: dict[str, dict[str, Any]] = {}
REFRESH_TOKENS: dict[str, dict[str, Any]] = {}
BLACKLISTED_TOKENS: set[str] = set()



def utc_now() -> datetime:
    return datetime.now(timezone.utc)



def iso_now() -> str:
    return utc_now().isoformat()



def make_id(prefix: str) -> str:
    return f"{prefix}-{secrets.token_hex(6)}"


def make_incremental_session_id() -> str:
    max_suffix = 0
    for session_id in SESSIONS.keys():
        match = re.match(r"^SESSION-(\d+)$", session_id)
        if not match:
            continue
        max_suffix = max(max_suffix, int(match.group(1)))
    return f"SESSION-{max_suffix + 1:03d}"



def infer_role_from_email(email: str) -> str:
    email = email.lower()
    if "admin" in email:
        return "admin"
    if "teacher" in email or "lecturer" in email:
        return "teacher"
    return "student"



def build_user_response(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": user["id"],
        "email": user["email"],
        "fullName": user["full_name"],
        "role": user["role"],
    }



def build_student_payload(student: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": student["id"],
        "studentId": student["id"],
        "student_code": student["student_code"],
        "studentCode": student["student_code"],
        "full_name": student["full_name"],
        "fullName": student["full_name"],
        "email": student.get("email"),
        "class_ids": student.get("class_ids", []),
        "classIds": student.get("class_ids", []),
        "classId": student.get("class_ids", [None])[0],
        "face_status": student.get("face_status", "pending"),
        "face_image_url": student.get("face_image_url"),
        "face_vector_id": student.get("face_vector_id"),
        "created_at": student.get("created_at"),
        "updated_at": student.get("updated_at"),
    }



def build_class_payload(class_item: dict[str, Any], include_students: bool = False) -> dict[str, Any]:
    payload = {
        "id": class_item["id"],
        "name": class_item["name"],
        "description": class_item.get("description"),
        "teacher_id": class_item.get("teacher_id"),
        "student_count": len(class_item.get("student_ids", [])),
        "created_at": class_item.get("created_at"),
        "updated_at": class_item.get("updated_at"),
    }
    if include_students:
        students_payload: list[dict[str, Any]] = []
        for student_id in class_item.get("student_ids", []):
            student = STUDENTS.get(student_id)
            if not student:
                try:
                    student = db.get_student(student_id)
                except Exception:
                    student = None
            if not student:
                continue
            students_payload.append(build_student_payload(student))
        payload["students"] = students_payload
    return payload



def build_attendance_payload(record: dict[str, Any]) -> dict[str, Any]:
    student = STUDENTS.get(record["student_id"])
    if not student:
        try:
            student = db.get_student(record["student_id"])
        except Exception:
            student = None
    return {
        "id": record["id"],
        "session_id": record["session_id"],
        "class_id": record["class_id"],
        "student_id": record["student_id"],
        "student_code": record.get("student_code") or (student.get("student_code") if student else None),
        "student_name": record.get("student_name") or (student.get("full_name") if student else None),
        "student": build_student_payload(student) if student else None,
        "status": record["status"],
        "confidence": record.get("confidence"),
        "image_url": record.get("image_url"),
        "recognized_at": record.get("recognized_at"),
        "created_at": record.get("created_at"),
        "updated_at": record.get("updated_at"),
        "marked_by": record.get("marked_by"),
        "note": record.get("note"),
    }



def upsert_attendance_record(
    *,
    session_id: str,
    class_id: str,
    student_id: str,
    status: str,
    confidence: float | None = None,
    image_url: str | None = None,
    marked_by: str = "system",
    note: str | None = None,
    recognized_at: str | None = None,
    attendance_id: str | None = None,
    student_code: str | None = None,
    student_name: str | None = None,
    duplicate_prevention: bool = True,
) -> dict[str, Any]:
    existing_record = None
    if duplicate_prevention:
        existing_record = next(
            (
                record
                for record in ATTENDANCE_RECORDS.values()
                if record["session_id"] == session_id and record["student_id"] == student_id
            ),
            None,
        )

    timestamp = recognized_at or iso_now()
    if existing_record is None:
        existing_record = {
            "id": attendance_id or make_id("att"),
            "session_id": session_id,
            "class_id": class_id,
            "student_id": student_id,
            "status": status,
            "confidence": confidence,
            "image_url": image_url,
            "student_code": student_code,
            "student_name": student_name,
            "recognized_at": timestamp,
            "created_at": timestamp,
            "updated_at": timestamp,
            "marked_by": marked_by,
            "note": note,
        }
        ATTENDANCE_RECORDS[existing_record["id"]] = existing_record
        try:
            db.save_attendance(existing_record)
        except Exception:
            pass
    else:
        existing_record["session_id"] = session_id
        existing_record["class_id"] = class_id
        existing_record["student_id"] = student_id
        existing_record["status"] = status
        existing_record["confidence"] = confidence if confidence is not None else existing_record.get("confidence")
        existing_record["image_url"] = image_url if image_url is not None else existing_record.get("image_url")
        if student_code is not None:
            existing_record["student_code"] = student_code
        if student_name is not None:
            existing_record["student_name"] = student_name
        existing_record["recognized_at"] = timestamp
        existing_record["updated_at"] = timestamp
        existing_record["marked_by"] = marked_by
        if note is not None:
            existing_record["note"] = note
        try:
            db.save_attendance(existing_record)
        except Exception:
            pass
    return build_attendance_payload(existing_record)



def build_session_payload(session: dict[str, Any], include_attendance: bool = False) -> dict[str, Any]:
    payload = {
        "id": session["id"],
        "session_name": session.get("session_name"),
        "class_id": session.get("class_id"),
        "status": session.get("status", "DRAFT"),
        "started_at": session.get("started_at"),
        "closed_at": session.get("closed_at"),
        "created_at": session.get("created_at"),
        "updated_at": session.get("updated_at"),
    }
    if include_attendance:
        payload["attendance"] = [
            build_attendance_payload(record)
            for record in ATTENDANCE_RECORDS.values()
            if record["session_id"] == session["id"]
        ]
    return payload



def paginate(items: list[dict[str, Any]], page: int, limit: int) -> dict[str, Any]:
    total = len(items)
    start = (page - 1) * limit
    end = start + limit
    return {"data": items[start:end], "total": total, "page": page, "limit": limit}



def get_user_by_email(email: str) -> dict[str, Any] | None:
    for user in USERS.values():
        if user["email"].lower() == email.lower():
            return user
    return None



def issue_token_pair(user: dict[str, Any]) -> dict[str, Any]:
    access_token = secrets.token_urlsafe(32)
    refresh_token = secrets.token_urlsafe(40)
    now = utc_now()

    ACCESS_TOKENS[access_token] = {
        "user_id": user["id"],
        "expires_at": now + timedelta(minutes=ACCESS_TOKEN_TTL_MINUTES),
        "created_at": now,
    }
    REFRESH_TOKENS[refresh_token] = {
        "user_id": user["id"],
        "expires_at": now + timedelta(days=REFRESH_TOKEN_TTL_DAYS),
        "created_at": now,
    }
    return {
        "token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_TTL_MINUTES * 60,
    }



async def redis_client_factory():
    return redis_client.from_url(REDIS_URL, decode_responses=True)



async def close_redis_client(client: Any) -> None:
    close_method = getattr(client, "aclose", None) or getattr(client, "close", None)
    if close_method is None:
        return
    result = close_method()
    if asyncio.iscoroutine(result):
        await result



async def publish_session_event(session_id: str, payload: dict[str, Any]) -> None:
    client = None
    try:
        client = await redis_client_factory()
        await client.publish(f"session:{session_id}", json.dumps(payload, ensure_ascii=False))
    except Exception:
        return
    finally:
        if client is not None:
            await close_redis_client(client)



def blacklist_token(token: str) -> None:
    BLACKLISTED_TOKENS.add(token)



async def resolve_user_from_token(token: str | None) -> dict[str, Any]:
    if not token:
        raise HTTPException(status_code=401, detail="Missing access token")
    if token in BLACKLISTED_TOKENS:
        raise HTTPException(status_code=401, detail="Token has been revoked")

    token_payload = ACCESS_TOKENS.get(token)
    if not token_payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    if token_payload["expires_at"] < utc_now():
        raise HTTPException(status_code=401, detail="Token expired")

    user = USERS.get(token_payload["user_id"])
    if not user:
        try:
            user = db.get_user(token_payload["user_id"])
        except Exception:
            user = None
        if user:
            USERS[user["id"]] = user
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user



async def get_current_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    token = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
    return await resolve_user_from_token(token)



async def get_optional_current_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return USERS["user-admin"]
    return await resolve_user_from_token(authorization.split(" ", 1)[1].strip())



async def get_ws_user(websocket: WebSocket) -> dict[str, Any]:
    auth_header = websocket.headers.get("authorization")
    token = websocket.query_params.get("token") or websocket.query_params.get("access_token")
    if auth_header and auth_header.lower().startswith("bearer "):
        token = auth_header.split(" ", 1)[1].strip()

    try:
        return await resolve_user_from_token(token)
    except HTTPException as exc:
        raise WebSocketException(code=1008, reason=exc.detail) from exc



def seed_demo_data() -> None:
    now = iso_now()
    for student in STUDENTS.values():
        student["created_at"] = now
        student["updated_at"] = now
    for class_item in CLASSES.values():
        class_item["created_at"] = now
        class_item["updated_at"] = now
    for session in SESSIONS.values():
        session["created_at"] = now
        session["updated_at"] = now
    for record in ATTENDANCE_RECORDS.values():
        record["created_at"] = now
        record["updated_at"] = now
        record["recognized_at"] = now



def seed_demo_enrollment(student_id: str, class_id: str) -> None:
    student = STUDENTS.get(student_id)
    class_item = CLASSES.get(class_id)
    if not student or not class_item:
        return
    if class_id not in student["class_ids"]:
        student["class_ids"].append(class_id)
    if student_id not in class_item["student_ids"]:
        class_item["student_ids"].append(student_id)


def ensure_default_demo_users() -> None:
    now = iso_now()
    try:
        db.create_tables()
    except Exception:
        pass

    for user in DEFAULT_DEMO_USERS.values():
        seeded_user = {
            **user,
            "created_at": now,
            "updated_at": now,
        }
        USERS[user["id"]] = seeded_user
        try:
            existing = db.get_user_by_email(user["email"])
        except Exception:
            existing = None
        if existing:
            continue
        try:
            db.save_user(seeded_user)
        except Exception:
            pass


seed_demo_data()
seed_demo_enrollment("stu-001", "AI-01")
seed_demo_enrollment("stu-002", "AI-01")
ensure_default_demo_users()


# Create DB tables and persist demo data where possible. Fail silently if DB not reachable.
try:
    db.create_tables()
    for user in USERS.values():
        try:
            db.save_user(user)
        except Exception:
            pass
    for student in STUDENTS.values():
        try:
            db.save_student(student)
        except Exception:
            pass
    for class_item in CLASSES.values():
        try:
            db.save_class(class_item)
        except Exception:
            pass
    for session in SESSIONS.values():
        try:
            db.save_session(session)
        except Exception:
            pass
    for record in ATTENDANCE_RECORDS.values():
        try:
            db.save_attendance(record)
        except Exception:
            pass
except Exception:
    pass



def run_face_registration_job(student_id: str, job_id: str, image_url: str) -> None:
    student = None
    try:
        student = db.get_student(student_id)
    except Exception:
        student = None
    if not student:
        student = STUDENTS.get(student_id)
    if not student:
        raise ValueError("Student not found")

    job = FACE_REGISTER_JOBS.setdefault(
        job_id,
        {
            "id": job_id,
            "student_id": student_id,
            "status": "queued",
            "image_url": image_url,
            "created_at": iso_now(),
            "updated_at": iso_now(),
        },
    )
    job["status"] = "queued"
    job["image_url"] = image_url
    job["updated_at"] = iso_now()

    try:
        db.update_student(student_id, {
            "face_status": "pending",
            "face_image_url": image_url,
        })
    except Exception:
        if student_id in STUDENTS:
            STUDENTS[student_id]["face_status"] = "pending"
            STUDENTS[student_id]["face_image_url"] = image_url
            STUDENTS[student_id]["updated_at"] = iso_now()

    celery_app.send_task(
        "process_face_registration",
        args=[
            student_id,
            image_url,
            job_id,
            student.get("student_code"),
            student.get("full_name"),
        ],
    )



async def simulate_recognition_job(job_payload: dict[str, Any]) -> None:
    await asyncio.sleep(0.1)
    session_id = job_payload["session_id"]
    class_id = job_payload["class_id"]
    if session_id not in SESSIONS or class_id not in CLASSES:
        return

    matched_student = next((student for student in STUDENTS.values() if class_id in student.get("class_ids", [])), None)
    if matched_student is None:
        await publish_session_event(session_id, {
            "type": "attendance.recognized",
            "session_id": session_id,
            "class_id": class_id,
            "status": "failed",
            "message": "No matching face found",
            "created_at": iso_now(),
        })
        return

    attendance_id = make_id("att")
    record = {
        "id": attendance_id,
        "session_id": session_id,
        "class_id": class_id,
        "student_id": matched_student["id"],
        "status": "present",
        "confidence": 0.93,
        "image_url": job_payload["frame_path"],
        "recognized_at": iso_now(),
        "created_at": iso_now(),
        "updated_at": iso_now(),
        "marked_by": "system",
        "note": None,
    }
    ATTENDANCE_RECORDS[attendance_id] = record
    await publish_session_event(session_id, {
        "type": "attendance.recognized",
        "session_id": session_id,
        "class_id": class_id,
        "attendance": build_attendance_payload(record),
        "created_at": iso_now(),
    })
