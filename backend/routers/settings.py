from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from services.settings_store import DEFAULT_SETTINGS, load_settings, save_settings
from services.store import get_optional_current_user

router = APIRouter(prefix="/settings", tags=["settings"])


def _validate_settings(payload: dict) -> dict:
    merged = {**DEFAULT_SETTINGS, **payload}

    confidence_threshold = merged["confidenceThreshold"]
    auto_capture_interval = merged["autoCaptureInterval"]
    recognition_cooldown = merged["recognitionCooldown"]
    max_faces_per_frame = merged["maxFacesPerFrame"]

    if not isinstance(confidence_threshold, (int, float)) or confidence_threshold < 0 or confidence_threshold > 1:
        raise HTTPException(status_code=400, detail="confidenceThreshold must be between 0 and 1")
    if not isinstance(auto_capture_interval, int) or auto_capture_interval < 500:
        raise HTTPException(status_code=400, detail="autoCaptureInterval must be at least 500")
    if not isinstance(recognition_cooldown, int) or recognition_cooldown < 0:
        raise HTTPException(status_code=400, detail="recognitionCooldown must be greater than or equal to 0")
    if not isinstance(max_faces_per_frame, int) or max_faces_per_frame < 1 or max_faces_per_frame > 20:
        raise HTTPException(status_code=400, detail="maxFacesPerFrame must be between 1 and 20")

    return merged


@router.get("")
async def get_settings(current_user: dict = Depends(get_optional_current_user)):
    return load_settings()


@router.put("")
async def update_settings(payload: dict, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")

    validated = _validate_settings(payload)
    return save_settings(validated)