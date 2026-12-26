import asyncio

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect

from app import db
from services.store import get_ws_user, redis_client_factory

router = APIRouter(tags=["realtime"])


@router.websocket("/ws/{session_id}")
async def ws_endpoint(websocket: WebSocket, session_id: str, current_user: dict = Depends(get_ws_user)):
    if current_user["role"] not in {"admin", "teacher"} or not db.get_session(session_id):
        await websocket.close(code=1008)
        return

    async with await redis_client_factory() as client, client.pubsub() as pubsub:
        await pubsub.subscribe(f"session:{session_id}")
        await websocket.accept()

        async def forward_events():
            async for message in pubsub.listen():
                if message["type"] == "message":
                    await websocket.send_text(message["data"])

        async def watch_disconnect():
            while True:
                await websocket.receive_text()

        tasks = {asyncio.create_task(forward_events()), asyncio.create_task(watch_disconnect())}
        try:
            done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for task in done:
                task.result()
        except WebSocketDisconnect:
            pass
        finally:
            for task in tasks:
                task.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
