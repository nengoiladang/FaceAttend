import json

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, WebSocketException

from services.settings_store import load_settings
from services.store import close_redis_client, get_ws_user, redis_client_factory, upsert_attendance_record, ws_manager
from app import db

router = APIRouter(tags=["realtime"])


@router.websocket("/ws/{session_id}")
async def ws_endpoint(websocket: WebSocket, session_id: str, current_user: dict = Depends(get_ws_user)):
    session_info = db.get_session(session_id)
    if not session_info:
        await websocket.close(code=1008)
        return

    duplicate_prevention = bool(load_settings().get("duplicatePrevention", True))

    await ws_manager.connect(session_id, websocket)
    client = None
    pubsub = None
    channel_name = f"session:{session_id}"

    try:
        client = await redis_client_factory()
        pubsub = client.pubsub()
        await pubsub.subscribe(channel_name)

        async for message in pubsub.listen():
            if message.get("type") != "message":
                continue

            data = message.get("data")
            if isinstance(data, str):
                try:
                    payload = json.loads(data)
                except json.JSONDecodeError:
                    payload = {"raw": data}
            else:
                payload = data

            payload_type = payload.get("type")
            if payload_type == "RECOGNITION_SUCCESS":
                student = payload.get("student") or {}
                student_id = student.get("id") or student.get("studentId")
                if student_id:
                    upsert_attendance_record(
                        session_id=payload.get("sessionId") or session_id,
                        class_id=payload.get("classId") or session_info["class_id"],
                        student_id=student_id,
                        status="present",
                        confidence=payload.get("confidence"),
                        marked_by="system",
                        recognized_at=payload.get("timestamp"),
                        student_code=student.get("studentCode") or student.get("student_code"),
                        student_name=student.get("name") or student.get("fullName") or student.get("full_name"),
                        duplicate_prevention=duplicate_prevention,
                    )
            elif payload_type == "RECOGNITION_BATCH_SUCCESS":
                for student_item in payload.get("students") or []:
                    student_id = student_item.get("id") or student_item.get("studentId")
                    if not student_id:
                        continue
                    upsert_attendance_record(
                        session_id=payload.get("sessionId") or session_id,
                        class_id=payload.get("classId") or session_info["class_id"],
                        student_id=student_id,
                        status="present",
                        confidence=student_item.get("confidence"),
                        marked_by="system",
                        recognized_at=payload.get("timestamp"),
                        student_code=student_item.get("studentCode") or student_item.get("student_code"),
                        student_name=student_item.get("name") or student_item.get("fullName") or student_item.get("full_name"),
                        duplicate_prevention=duplicate_prevention,
                    )

            await websocket.send_json(payload)
    except WebSocketDisconnect:
        pass
    except WebSocketException:
        raise
    finally:
        ws_manager.disconnect(session_id, websocket)
        if pubsub is not None:
            try:
                await pubsub.unsubscribe(channel_name)
                close_method = getattr(pubsub, "aclose", None) or getattr(pubsub, "close", None)
                if close_method is not None:
                    result = close_method()
                    if hasattr(result, "__await__"):
                        await result
            except Exception:
                pass
        if client is not None:
            await close_redis_client(client)
