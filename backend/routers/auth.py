from fastapi import APIRouter, Depends, Header, HTTPException

from schemas.common import LoginRequest, RefreshRequest
from services.store import (
    blacklist_token,
    build_user_response,
    get_current_user,
    get_optional_current_user,
    issue_token_pair,
    infer_role_from_email,
    ensure_default_demo_users,
)
from app import db

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login")
async def login(payload: LoginRequest):
    ensure_default_demo_users()
    user = db.get_user_by_email(payload.email)
    if user is None:
        if payload.password != "123456":
            raise HTTPException(status_code=401, detail="Invalid credentials")

        user = {
            "id": payload.email,
            "email": payload.email,
            "password": payload.password,
            "full_name": payload.email.split("@")[0].replace(".", " ").title(),
            "role": infer_role_from_email(payload.email),
        }
        try:
            db.save_user(user)
        except Exception:
            # fallback to in-memory if DB unavailable
            from services.store import USERS as _USERS

            _USERS[user["id"]] = user
    elif user["password"] != payload.password:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token_data = issue_token_pair(user)
    return {**token_data, "user": build_user_response(user)}


@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return build_user_response(current_user)


@router.post("/logout")
async def logout(
    current_user: dict = Depends(get_current_user),
    authorization: str | None = Header(default=None),
):
    token = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
    if token:
        blacklist_token(token)
    return {"success": True, "message": "Logged out", "user": build_user_response(current_user)}


@router.post("/refresh")
async def refresh_token(payload: RefreshRequest):
    from services.store import REFRESH_TOKENS, utc_now

    refresh_payload = REFRESH_TOKENS.get(payload.refresh_token)
    if not refresh_payload:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    if refresh_payload["expires_at"] < utc_now():
        raise HTTPException(status_code=401, detail="Refresh token expired")

    user = db.get_user(refresh_payload["user_id"]) or None
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    token_data = issue_token_pair(user)
    return {**token_data, "user": build_user_response(user)}
