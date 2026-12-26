from __future__ import annotations

import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import Header, HTTPException, WebSocket, WebSocketException

import redis.asyncio as redis_client
from celery import Celery
from redis import Redis
from app import db

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
results = Redis.from_url(REDIS_URL, decode_responses=True)
ACCESS_TOKEN_TTL_MINUTES = 60
REFRESH_TOKEN_TTL_DAYS = 7
CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", REDIS_URL)
CELERY_BACKEND_URL = os.getenv("CELERY_BACKEND_URL", "redis://localhost:6379/1")

celery_app = Celery(
    "face_backend",
    broker=CELERY_BROKER_URL,
    backend=CELERY_BACKEND_URL,
)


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
        "face_status": "pending",
        "face_vector_id": None,
        "face_image_url": None,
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

    try:
        for session in db.list_sessions():
            session_id = session.get("id", "")
            match = re.match(r"^SESSION-(\d+)$", session_id)
            if not match:
                continue
            max_suffix = max(max_suffix, int(match.group(1)))
    except Exception:
        # Fall back to the in-memory seed data if the DB is unavailable.
        pass

    return f"SESSION-{max_suffix + 1:03d}"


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
        "classId": (student.get("class_ids") or [None])[0],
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
            student = db.get_student(student_id)
            if not student:
                continue
            students_payload.append(build_student_payload(student))
        payload["students"] = students_payload
    return payload


def build_attendance_payload(record: dict[str, Any]) -> dict[str, Any]:
    student = db.get_student(record["student_id"])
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
            for record in db.list_attendance(session_id=session["id"])
        ]
    return payload


def paginate(items: list[dict[str, Any]], page: int, limit: int) -> dict[str, Any]:
    total = len(items)
    start = (page - 1) * limit
    end = start + limit
    return {"data": items[start:end], "total": total, "page": page, "limit": limit}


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

    user = db.get_user(token_payload["user_id"])
    if not user or user.get("status") != "active":
        raise HTTPException(status_code=401, detail="User unavailable")
    return user


async def get_current_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    token = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
    return await resolve_user_from_token(token)


async def get_staff_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    user = await get_current_user(authorization)
    if user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")
    return user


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
    db.create_tables()
    now = iso_now()
    for user in DEFAULT_DEMO_USERS.values():
        if not db.get_user_by_email(user["email"]) and not db.get_user(user["id"]):
            db.save_user({**user, "created_at": now, "updated_at": now})
    # Seed a new installation only. Never re-open sessions or overwrite real enrollments.
    if db.list_sessions() or db.list_classes() or db.list_students():
        return
    for items, save in ((STUDENTS, db.save_student), (CLASSES, db.save_class), (SESSIONS, db.save_session)):
        for item in items.values():
            save({**item, "created_at": now, "updated_at": now})
