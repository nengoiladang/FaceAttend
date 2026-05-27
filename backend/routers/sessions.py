from fastapi import APIRouter, Depends, HTTPException, Query, Response

from schemas.common import SessionCreateRequest
from services.store import ATTENDANCE_RECORDS, build_session_payload, get_optional_current_user, iso_now, make_incremental_session_id, paginate
from app import db

router = APIRouter(prefix="/sessions", tags=["sessions"])


@router.get("")
async def get_sessions(
    classId: str | None = None,
    status: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: dict = Depends(get_optional_current_user),
):
    sessions = db.list_sessions()

    if classId:
        sessions = [session for session in sessions if session.get("class_id") == classId]
    if status:
        sessions = [session for session in sessions if session.get("status") == status]

    sessions = sorted(sessions, key=lambda item: item.get("created_at"), reverse=True)
    return paginate([build_session_payload(session) for session in sessions], page, limit)


@router.post("")
async def create_session(payload: SessionCreateRequest, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")
    if not db.get_class(payload.class_id):
        raise HTTPException(status_code=404, detail="Class not found")

    session_id = make_incremental_session_id()
    session = {
        "id": session_id,
        "session_name": payload.session_name,
        "class_id": payload.class_id,
        "status": "DRAFT",
        "started_at": None,
        "closed_at": None,
        "created_at": iso_now(),
        "updated_at": iso_now(),
    }
    created = db.create_session(session)
    return build_session_payload(created)


@router.get("/active")
async def get_active_sessions(current_user: dict = Depends(get_optional_current_user)):
    sessions = [s for s in db.list_sessions() if s.get("status") == "ACTIVE"]
    return [build_session_payload(session) for session in sessions]


@router.get("/{session_id}")
async def get_session_detail(session_id: str, current_user: dict = Depends(get_optional_current_user)):
    session = db.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    # include attendance
    session_payload = build_session_payload(session, include_attendance=False)
    session_payload["attendance"] = db.list_attendance(session_id=session_id)
    return session_payload


@router.patch("/{session_id}/start")
async def start_session(session_id: str, current_user: dict = Depends(get_optional_current_user)):
    session = db.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session["status"] != "DRAFT":
        raise HTTPException(status_code=400, detail="Only DRAFT sessions can be started")
    updated = db.update_session(session_id, {"status": "ACTIVE", "started_at": iso_now(), "updated_at": iso_now()})
    return {"message": "Session started", "session": build_session_payload(updated)}


@router.patch("/{session_id}/close")
async def close_session(session_id: str, current_user: dict = Depends(get_optional_current_user)):
    session = db.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session["status"] != "ACTIVE":
        raise HTTPException(status_code=400, detail="Only ACTIVE sessions can be closed")
    updated = db.update_session(session_id, {"status": "CLOSED", "closed_at": iso_now(), "updated_at": iso_now()})
    return {"message": "Session closed", "session": build_session_payload(updated)}


@router.delete("/{session_id}")
async def delete_session(session_id: str, current_user: dict = Depends(get_optional_current_user)):
    session = db.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session["status"] != "DRAFT":
        raise HTTPException(status_code=400, detail="Only DRAFT sessions can be deleted")
    db.delete_session(session_id)
    # remove attendance for session
    # (best-effort) - could implement cascade/deletes in DB schema
    return {"success": True, "deleted_session_id": session_id}


@router.get("/{session_id}/export")
async def export_session_csv(session_id: str, current_user: dict = Depends(get_optional_current_user)):
    session = db.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    rows = ["attendance_id,session_id,class_id,student_id,student_code,full_name,status,confidence,recognized_at"]
    for record in db.list_attendance(session_id=session_id):
        rows.append(
            f'{record["id"]},{record["session_id"]},{record["class_id"]},{record["student_id"]},'
            f'{record.get("student_code","")},{record.get("student_name","")},'
            f'{record["status"]},{record.get("confidence", "")},{record.get("recognized_at", "")}')

    return Response(content="\n".join(rows), media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="session-{session_id}.csv"'})
