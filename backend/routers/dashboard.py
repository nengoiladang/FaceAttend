from fastapi import APIRouter, Depends, Query

from services.store import build_attendance_payload, get_optional_current_user
from app import db

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/stats")
async def get_dashboard_stats(
    classId: str | None = Query(default=None),
    current_user: dict = Depends(get_optional_current_user),
):
    if current_user["role"] != "student":
        return {
            "classes": [],
            "attendanceRecords": [],
            "totalAttendance": 0,
            "selectedClassId": classId,
        }
    student = next((item for item in db.list_students() if item.get("user_id") == current_user["id"]), None)
    if not student:
        return {
            "classes": [],
            "attendanceRecords": [],
            "totalAttendance": 0,
            "selectedClassId": classId,
        }
    class_ids = list(student.get("class_ids", []))
    classes = [db.get_class(class_id) for class_id in class_ids if db.get_class(class_id)]

    attendance_records = db.list_attendance(student_id=student["id"])
    if classId:
        attendance_records = [record for record in attendance_records if record["class_id"] == classId]

    attendance_records = sorted(
        attendance_records,
        key=lambda item: item.get("recognized_at") or item.get("created_at") or "",
        reverse=True,
    )

    return {
        "classes": [
            {
                "id": class_item["id"],
                "name": class_item["name"],
            }
            for class_item in classes
        ],
        "attendanceRecords": [
            {
                **build_attendance_payload(record),
                "time": record.get("recognized_at") or record.get("created_at"),
                "sessionName": (db.get_session(record["session_id"]) or {}).get("session_name"),
                "status": record.get("status", "unknown").upper(),
            }
            for record in attendance_records
        ],
        "totalAttendance": len(attendance_records),
        "selectedClassId": classId,
    }