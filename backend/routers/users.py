from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException

from app import db
from services.store import ensure_default_demo_users, get_optional_current_user, make_id

router = APIRouter(prefix="/users", tags=["users"])


def _normalize_user(user: dict) -> dict:
    return {
        "id": user["id"],
        "fullName": user.get("full_name"),
        "email": user.get("email"),
        "role": user.get("role"),
        "status": user.get("status") or "active",
        "createdAt": user.get("created_at"),
    }


@router.get("")
async def get_users(current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")
    ensure_default_demo_users()
    return {"users": [_normalize_user(user) for user in db.list_users()]}


@router.post("")
async def create_user(payload: dict, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")

    full_name = payload.get("fullName") or payload.get("full_name")
    email = payload.get("email")
    password = payload.get("password")
    role = payload.get("role") or "teacher"
    if not full_name or not email or not password:
        raise HTTPException(status_code=400, detail="fullName, email and password are required")
    if role not in {"admin", "teacher", "student"}:
        raise HTTPException(status_code=400, detail="Invalid role")
    if db.get_user_by_email(email):
        raise HTTPException(status_code=409, detail="email already exists")

    user = {
        "id": make_id("user"),
        "full_name": full_name,
        "email": email,
        "password": password,
        "role": role,
        "status": payload.get("status") or "active",
        "created_at": datetime.utcnow().isoformat(),
        "updated_at": datetime.utcnow().isoformat(),
    }
    created = db.create_user(user)

    try:
        from services.store import USERS as _USERS

        _USERS[created["id"]] = created
    except Exception:
        pass

    return {"success": True, "user": _normalize_user(created)}


@router.patch("/{user_id}/role")
async def update_user_role(user_id: str, payload: dict, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")
    role = payload.get("role")
    if role not in {"admin", "teacher", "student"}:
        raise HTTPException(status_code=400, detail="Invalid role")

    updated = db.update_user(user_id, {"role": role})
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return {"success": True, "user": _normalize_user(updated)}


@router.patch("/{user_id}/status")
async def update_user_status(user_id: str, payload: dict, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")
    status = payload.get("status")
    if status not in {"active", "inactive"}:
        raise HTTPException(status_code=400, detail="Invalid status")

    updated = db.update_user(user_id, {"status": status})
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return {"success": True, "user": _normalize_user(updated)}


@router.delete("/{user_id}")
async def delete_user(user_id: str, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")

    existed = db.delete_user(user_id)
    if not existed:
        raise HTTPException(status_code=404, detail="User not found")
    return {"success": True}