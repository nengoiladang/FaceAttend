from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from . import models


POSTGRES_USER = os.getenv("POSTGRES_USER", "admin")
POSTGRES_PASSWORD = os.getenv("POSTGRES_PASSWORD", "password")
POSTGRES_HOST = os.getenv("POSTGRES_HOST", "localhost")
POSTGRES_PORT = os.getenv("POSTGRES_PORT", "5432")
POSTGRES_DB = os.getenv("POSTGRES_DB", "attendance_db")


def _utc_timestamp() -> datetime:
    # Existing columns store UTC in TIMESTAMP WITHOUT TIME ZONE.
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _build_url() -> str:
    return f"postgresql+psycopg2://{POSTGRES_USER}:{POSTGRES_PASSWORD}@{POSTGRES_HOST}:{POSTGRES_PORT}/{POSTGRES_DB}"


ENGINE = create_engine(_build_url(), echo=False, future=True)
SessionLocal = sessionmaker(bind=ENGINE, autoflush=False, autocommit=False)


def create_tables() -> None:
    models.Base.metadata.create_all(bind=ENGINE)
    try:
        ensure_schema()
    except Exception:
        pass


def ensure_schema() -> None:
    # Patch existing DB schema to add missing columns that may be
    # present in models but absent in an older database.
    with ENGINE.begin() as conn:
        try:
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR;"))
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMP;"))
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP;"))
        except Exception:
            # best-effort: don't fail startup for schema adjustments
            pass


def save_user(user: dict[str, Any]) -> None:
    db = SessionLocal()
    try:
        obj = models.User(
            id=user["id"],
            email=user.get("email"),
            password=user.get("password"),
            full_name=user.get("full_name"),
            role=user.get("role"),
            status=user.get("status"),
            created_at=_parse_iso(user.get("created_at")),
            updated_at=_parse_iso(user.get("updated_at")),
        )
        db.merge(obj)
        db.commit()
    finally:
        db.close()


def save_student(student: dict[str, Any]) -> None:
    db = SessionLocal()
    try:
        obj = models.Student(
            id=student["id"],
            student_code=student.get("student_code"),
            full_name=student.get("full_name"),
            email=student.get("email"),
            class_ids=','.join(student.get("class_ids", [])),
            user_id=student.get("user_id"),
            face_status=student.get("face_status"),
            face_vector_id=student.get("face_vector_id"),
            face_image_url=student.get("face_image_url"),
            created_at=_parse_iso(student.get("created_at")),
            updated_at=_parse_iso(student.get("updated_at")),
        )
        db.merge(obj)
        db.commit()
    finally:
        db.close()


def save_class(class_item: dict[str, Any]) -> None:
    db = SessionLocal()
    try:
        obj = models.Class(
            id=class_item["id"],
            name=class_item.get("name"),
            description=class_item.get("description"),
            teacher_id=class_item.get("teacher_id"),
            student_ids=','.join(class_item.get("student_ids", [])),
            created_at=_parse_iso(class_item.get("created_at")),
            updated_at=_parse_iso(class_item.get("updated_at")),
        )
        db.merge(obj)
        db.commit()
    finally:
        db.close()


def save_session(session: dict[str, Any]) -> None:
    db = SessionLocal()
    try:
        obj = models.Session(
            id=session["id"],
            session_name=session.get("session_name"),
            class_id=session.get("class_id"),
            status=session.get("status"),
            started_at=_parse_iso(session.get("started_at")),
            closed_at=_parse_iso(session.get("closed_at")),
            created_at=_parse_iso(session.get("created_at")),
            updated_at=_parse_iso(session.get("updated_at")),
        )
        db.merge(obj)
        db.commit()
    finally:
        db.close()


def save_attendance(record: dict[str, Any]) -> None:
    db = SessionLocal()
    try:
        obj = models.Attendance(
            id=record["id"],
            session_id=record.get("session_id"),
            class_id=record.get("class_id"),
            student_id=record.get("student_id"),
            status=record.get("status"),
            confidence=record.get("confidence"),
            image_url=record.get("image_url"),
            recognized_at=_parse_iso(record.get("recognized_at")),
            created_at=_parse_iso(record.get("created_at")),
            updated_at=_parse_iso(record.get("updated_at")),
            marked_by=record.get("marked_by"),
            note=record.get("note"),
            student_code=record.get("student_code"),
            student_name=record.get("student_name"),
        )
        db.merge(obj)
        db.commit()
    finally:
        db.close()


def _parse_iso(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value)
    except Exception:
        return None


def _obj_to_dict(obj: Any) -> dict[str, Any]:
    if obj is None:
        return None
    if isinstance(obj, models.Student):
        return {
            "id": obj.id,
            "student_code": obj.student_code,
            "full_name": obj.full_name,
            "email": obj.email,
            "class_ids": obj.class_ids.split(",") if obj.class_ids else [],
            "user_id": obj.user_id,
            "face_status": obj.face_status,
            "face_vector_id": obj.face_vector_id,
            "face_image_url": obj.face_image_url,
            "created_at": obj.created_at.isoformat() if obj.created_at else None,
            "updated_at": obj.updated_at.isoformat() if obj.updated_at else None,
        }
    if isinstance(obj, models.Class):
        return {
            "id": obj.id,
            "name": obj.name,
            "description": obj.description,
            "teacher_id": obj.teacher_id,
            "student_ids": obj.student_ids.split(",") if obj.student_ids else [],
            "created_at": obj.created_at.isoformat() if obj.created_at else None,
            "updated_at": obj.updated_at.isoformat() if obj.updated_at else None,
        }
    if isinstance(obj, models.Session):
        return {
            "id": obj.id,
            "session_name": obj.session_name,
            "class_id": obj.class_id,
            "status": obj.status,
            "started_at": obj.started_at.isoformat() if obj.started_at else None,
            "closed_at": obj.closed_at.isoformat() if obj.closed_at else None,
            "created_at": obj.created_at.isoformat() if obj.created_at else None,
            "updated_at": obj.updated_at.isoformat() if obj.updated_at else None,
        }
    if isinstance(obj, models.Attendance):
        return {
            "id": obj.id,
            "session_id": obj.session_id,
            "class_id": obj.class_id,
            "student_id": obj.student_id,
            "student_code": obj.student_code,
            "student_name": obj.student_name,
            "status": obj.status,
            "confidence": obj.confidence,
            "image_url": obj.image_url,
            "recognized_at": obj.recognized_at.isoformat() if obj.recognized_at else None,
            "created_at": obj.created_at.isoformat() if obj.created_at else None,
            "updated_at": obj.updated_at.isoformat() if obj.updated_at else None,
            "marked_by": obj.marked_by,
            "note": obj.note,
        }
    if isinstance(obj, models.User):
        return {
            "id": obj.id,
            "email": obj.email,
            "password": obj.password,
            "full_name": obj.full_name,
            "role": obj.role,
            "status": obj.status or "active",
            "created_at": obj.created_at.isoformat() if obj.created_at else None,
            "updated_at": obj.updated_at.isoformat() if obj.updated_at else None,
        }
    return {}


def get_student(student_id: str) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.get(models.Student, student_id)
        return _obj_to_dict(obj) if obj else None
    finally:
        db.close()


def get_user(user_id: str) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.get(models.User, user_id)
        return _obj_to_dict(obj) if obj else None
    finally:
        db.close()


def get_user_by_email(email: str) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.query(models.User).filter(models.User.email == email).first()
        return _obj_to_dict(obj) if obj else None
    finally:
        db.close()


def list_users() -> list[dict[str, Any]]:
    db = SessionLocal()
    try:
        rows = db.query(models.User).all()
        return [_obj_to_dict(row) for row in rows]
    finally:
        db.close()


def create_user(user: dict[str, Any]) -> dict[str, Any]:
    db = SessionLocal()
    try:
        obj = models.User(
            id=user["id"],
            email=user.get("email"),
            password=user.get("password"),
            full_name=user.get("full_name"),
            role=user.get("role"),
            status=user.get("status") or "active",
            created_at=_parse_iso(user.get("created_at")) or _utc_timestamp(),
            updated_at=_parse_iso(user.get("updated_at")) or _utc_timestamp(),
        )
        db.add(obj)
        db.commit()
        return _obj_to_dict(obj)
    finally:
        db.close()


def update_user(user_id: str, changes: dict[str, Any]) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.get(models.User, user_id)
        if not obj:
            return None
        for key, value in changes.items():
            if key in {"id", "created_at"}:
                continue
            if hasattr(obj, key):
                setattr(obj, key, value)
        obj.updated_at = _utc_timestamp()
        db.add(obj)
        db.commit()
        return _obj_to_dict(obj)
    finally:
        db.close()


def delete_user(user_id: str) -> bool:
    db = SessionLocal()
    try:
        obj = db.get(models.User, user_id)
        if not obj:
            return False
        db.delete(obj)
        db.commit()
        return True
    finally:
        db.close()


def list_students() -> list[dict[str, Any]]:
    db = SessionLocal()
    try:
        rows = db.query(models.Student).all()
        return [_obj_to_dict(r) for r in rows]
    finally:
        db.close()


def create_student(student: dict[str, Any]) -> dict[str, Any]:
    db = SessionLocal()
    try:
        obj = models.Student(
            id=student["id"],
            student_code=student.get("student_code"),
            full_name=student.get("full_name"),
            email=student.get("email"),
            class_ids=','.join(student.get("class_ids", [])),
            user_id=student.get("user_id"),
            face_status=student.get("face_status"),
            face_vector_id=student.get("face_vector_id"),
            face_image_url=student.get("face_image_url"),
            created_at=_parse_iso(student.get("created_at")) or _utc_timestamp(),
            updated_at=_parse_iso(student.get("updated_at")) or _utc_timestamp(),
        )
        db.add(obj)
        db.commit()
        return _obj_to_dict(obj)
    finally:
        db.close()


def update_student(student_id: str, changes: dict[str, Any]) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.get(models.Student, student_id)
        if not obj:
            return None

        for key, value in changes.items():
            if key in {"id", "created_at"}:
                continue
            if key == "class_ids":
                obj.class_ids = ','.join(value or [])
                continue
            if hasattr(obj, key):
                setattr(obj, key, value)
        obj.updated_at = _utc_timestamp()
        db.add(obj)
        db.commit()
        return _obj_to_dict(obj)
    finally:
        db.close()


def delete_student(student_id: str) -> bool:
    db = SessionLocal()
    try:
        obj = db.get(models.Student, student_id)
        if not obj:
            return False
        db.delete(obj)
        db.commit()
        return True
    finally:
        db.close()


def add_student_to_class(class_id: str, student_id: str) -> None:
    db = SessionLocal()
    try:
        cls = db.get(models.Class, class_id)
        student = db.get(models.Student, student_id)
        if not cls or not student:
            return
        student_ids = set(cls.student_ids.split(",")) if cls.student_ids else set()
        if student_id not in student_ids:
            student_ids.add(student_id)
            cls.student_ids = ','.join(student_ids)
        class_ids = set(student.class_ids.split(",")) if student.class_ids else set()
        if class_id not in class_ids:
            class_ids.add(class_id)
            student.class_ids = ','.join(class_ids)
        db.add(cls)
        db.add(student)
        db.commit()
    finally:
        db.close()


def remove_student_from_class(class_id: str, student_id: str) -> None:
    db = SessionLocal()
    try:
        cls = db.get(models.Class, class_id)
        student = db.get(models.Student, student_id)
        if not cls or not student:
            return
        cls_ids = set(cls.student_ids.split(",")) if cls.student_ids else set()
        if student_id in cls_ids:
            cls_ids.remove(student_id)
            cls.student_ids = ','.join(cls_ids)
        stu_cls_ids = set(student.class_ids.split(",")) if student.class_ids else set()
        if class_id in stu_cls_ids:
            stu_cls_ids.remove(class_id)
            student.class_ids = ','.join(stu_cls_ids)
        db.add(cls)
        db.add(student)
        db.commit()
    finally:
        db.close()


def list_classes() -> list[dict[str, Any]]:
    db = SessionLocal()
    try:
        rows = db.query(models.Class).all()
        return [_obj_to_dict(r) for r in rows]
    finally:
        db.close()


def get_class(class_id: str) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.get(models.Class, class_id)
        return _obj_to_dict(obj) if obj else None
    finally:
        db.close()


def create_class(class_item: dict[str, Any]) -> dict[str, Any]:
    db = SessionLocal()
    try:
        obj = models.Class(
            id=class_item["id"],
            name=class_item.get("name"),
            description=class_item.get("description"),
            teacher_id=class_item.get("teacher_id"),
            student_ids=','.join(class_item.get("student_ids", [])),
            created_at=_parse_iso(class_item.get("created_at")) or _utc_timestamp(),
            updated_at=_parse_iso(class_item.get("updated_at")) or _utc_timestamp(),
        )
        db.add(obj)
        db.commit()
        return _obj_to_dict(obj)
    finally:
        db.close()


def update_class(class_id: str, changes: dict[str, Any]) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.get(models.Class, class_id)
        if not obj:
            return None
        if "name" in changes:
            obj.name = changes.get("name")
        if "description" in changes:
            obj.description = changes.get("description")
        if "teacher_id" in changes:
            obj.teacher_id = changes.get("teacher_id")
        obj.updated_at = _utc_timestamp()
        db.add(obj)
        db.commit()
        return _obj_to_dict(obj)
    finally:
        db.close()


def delete_class(class_id: str) -> bool:
    db = SessionLocal()
    try:
        obj = db.get(models.Class, class_id)
        if not obj:
            return False
        db.delete(obj)
        db.commit()
        return True
    finally:
        db.close()


def list_sessions() -> list[dict[str, Any]]:
    db = SessionLocal()
    try:
        rows = db.query(models.Session).all()
        return [_obj_to_dict(r) for r in rows]
    finally:
        db.close()


def get_session(session_id: str) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.get(models.Session, session_id)
        return _obj_to_dict(obj) if obj else None
    finally:
        db.close()


def create_session(session: dict[str, Any]) -> dict[str, Any]:
    db = SessionLocal()
    try:
        obj = models.Session(
            id=session["id"],
            session_name=session.get("session_name"),
            class_id=session.get("class_id"),
            status=session.get("status"),
            started_at=_parse_iso(session.get("started_at")),
            closed_at=_parse_iso(session.get("closed_at")),
            created_at=_parse_iso(session.get("created_at")) or _utc_timestamp(),
            updated_at=_parse_iso(session.get("updated_at")) or _utc_timestamp(),
        )
        db.add(obj)
        db.commit()
        return _obj_to_dict(obj)
    finally:
        db.close()


def update_session(session_id: str, changes: dict[str, Any]) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.get(models.Session, session_id)
        if not obj:
            return None
        for k, v in changes.items():
            if hasattr(obj, k):
                if k in {"started_at", "closed_at", "recognized_at", "updated_at"} and isinstance(v, str):
                    v = _parse_iso(v)
                setattr(obj, k, v)
        obj.updated_at = _utc_timestamp()
        db.add(obj)
        db.commit()
        return _obj_to_dict(obj)
    finally:
        db.close()


def delete_session(session_id: str) -> bool:
    db = SessionLocal()
    try:
        obj = db.get(models.Session, session_id)
        if not obj:
            return False
        db.delete(obj)
        db.commit()
        return True
    finally:
        db.close()


def list_attendance(class_id: str | None = None, session_id: str | None = None, student_id: str | None = None) -> list[dict[str, Any]]:
    db = SessionLocal()
    try:
        q = db.query(models.Attendance)
        if class_id:
            q = q.filter(models.Attendance.class_id == class_id)
        if session_id:
            q = q.filter(models.Attendance.session_id == session_id)
        if student_id:
            q = q.filter(models.Attendance.student_id == student_id)
        rows = q.all()
        return [_obj_to_dict(r) for r in rows]
    finally:
        db.close()


def get_attendance(attendance_id: str) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.get(models.Attendance, attendance_id)
        return _obj_to_dict(obj) if obj else None
    finally:
        db.close()


def create_attendance(record: dict[str, Any]) -> dict[str, Any]:
    db = SessionLocal()
    try:
        obj = models.Attendance(
            id=record["id"],
            session_id=record.get("session_id"),
            class_id=record.get("class_id"),
            student_id=record.get("student_id"),
            student_code=record.get("student_code"),
            student_name=record.get("student_name"),
            status=record.get("status"),
            confidence=record.get("confidence"),
            image_url=record.get("image_url"),
            recognized_at=_parse_iso(record.get("recognized_at")),
            created_at=_parse_iso(record.get("created_at")) or _utc_timestamp(),
            updated_at=_parse_iso(record.get("updated_at")) or _utc_timestamp(),
            marked_by=record.get("marked_by"),
            note=record.get("note"),
        )
        db.add(obj)
        db.commit()
        return _obj_to_dict(obj)
    finally:
        db.close()


def update_attendance(attendance_id: str, changes: dict[str, Any]) -> dict[str, Any] | None:
    db = SessionLocal()
    try:
        obj = db.get(models.Attendance, attendance_id)
        if not obj:
            return None
        for k, v in changes.items():
            if hasattr(obj, k):
                if k in {"started_at", "closed_at", "recognized_at", "updated_at"} and isinstance(v, str):
                    v = _parse_iso(v)
                setattr(obj, k, v)
        obj.updated_at = _utc_timestamp()
        db.add(obj)
        db.commit()
        return _obj_to_dict(obj)
    finally:
        db.close()


