from __future__ import annotations

import json
from pathlib import Path
from threading import Lock
from typing import Any


DEFAULT_SETTINGS: dict[str, Any] = {
    "confidenceThreshold": 0.75,
    "autoCaptureInterval": 3000,
    "duplicatePrevention": True,
    "recognitionCooldown": 30,
    "saveUnknownFaces": True,
    "saveAttendanceSnapshots": True,
    "maxFacesPerFrame": 1,
}

SETTINGS_FILE = Path(__file__).resolve().parents[1] / "data" / "system-settings.json"
_LOCK = Lock()


def _coerce_settings(payload: dict[str, Any] | None) -> dict[str, Any]:
    data = {**DEFAULT_SETTINGS}
    if not payload:
        return data

    for key, default_value in DEFAULT_SETTINGS.items():
        if key not in payload:
            continue
        value = payload.get(key)
        if isinstance(default_value, bool):
            data[key] = bool(value)
        elif isinstance(default_value, int):
            try:
                data[key] = int(value)
            except (TypeError, ValueError):
                data[key] = default_value
        elif isinstance(default_value, float):
            try:
                data[key] = float(value)
            except (TypeError, ValueError):
                data[key] = default_value
        else:
            data[key] = value
    return data


def load_settings() -> dict[str, Any]:
    with _LOCK:
        if not SETTINGS_FILE.exists():
            return {**DEFAULT_SETTINGS}

        try:
            with SETTINGS_FILE.open("r", encoding="utf-8") as file:
                payload = json.load(file)
        except Exception:
            return {**DEFAULT_SETTINGS}

        if not isinstance(payload, dict):
            return {**DEFAULT_SETTINGS}
        return _coerce_settings(payload)


def save_settings(payload: dict[str, Any]) -> dict[str, Any]:
    settings = _coerce_settings(payload)
    SETTINGS_FILE.parent.mkdir(parents=True, exist_ok=True)

    with _LOCK:
        with SETTINGS_FILE.open("w", encoding="utf-8") as file:
            json.dump(settings, file, indent=2, ensure_ascii=False)
            file.write("\n")

    return settings