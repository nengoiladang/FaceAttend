"""Database boundary shared with Celery. No dependency on HTTP or WebSockets."""
from datetime import datetime, timezone

from app import db, models


class InvalidAttendance(ValueError):
    pass


def finish_registration(student_id, image_url, vector_id=None, upsert=None):
    with db.SessionLocal.begin() as tx:
        student = tx.get(models.Student, student_id, with_for_update=True)
        if not student or student.face_image_url != image_url:
            return False  # Student deleted or a newer upload took precedence.
        if upsert:
            upsert()
        student.face_status = "completed" if vector_id else "failed"
        student.face_vector_id = vector_id
        student.updated_at = datetime.now(timezone.utc)
        return True


def record_match(session_id, class_id, student_id, image_url, score, job_id, snapshot, settings):
    # Serialize checks against session closure and concurrent recognition jobs.
    with db.SessionLocal.begin() as tx:
        session = tx.get(models.Session, session_id, with_for_update=True)
        if not session or session.status != "ACTIVE" or session.class_id != class_id:
            raise InvalidAttendance("SESSION_CLOSED")
        student = tx.get(models.Student, student_id, with_for_update=True)
        if not student or class_id not in (student.class_ids or "").split(","):
            raise InvalidAttendance("NOT_IN_CLASS")
        if not image_url or student.face_image_url != image_url or student.face_status != "completed":
            raise InvalidAttendance("NO_ENROLLMENT")

        now = datetime.now(timezone.utc).replace(tzinfo=None)
        previous = (tx.query(models.Attendance)
                    .filter_by(session_id=session_id, student_id=student_id, status="present")
                    .order_by(models.Attendance.created_at.desc()).first())
        duplicate = tx.get(models.Attendance, job_id)
        if previous and (settings["duplicatePrevention"] or (
            previous.created_at and (now - previous.created_at).total_seconds() < settings["recognitionCooldown"]
        )):
            duplicate = previous
        if not duplicate:
            tx.add(models.Attendance(
                id=job_id, session_id=session_id, class_id=class_id, student_id=student_id,
                student_code=student.student_code, student_name=student.full_name,
                status="present", confidence=score, image_url=snapshot, marked_by="system",
                recognized_at=now, created_at=now, updated_at=now,
            ))
        timestamp = (duplicate.recognized_at if duplicate else None) or now
        return {
            "student": {"id": student.id, "name": student.full_name, "studentCode": student.student_code},
            "alreadyCheckedIn": bool(duplicate), "confidence": score,
            "timestamp": timestamp.isoformat() + "Z",
        }
