from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response

from services.store import seed_demo_data
from routers.auth import router as auth_router
from routers.attendance import router as attendance_router
from routers.dashboard import router as dashboard_router
from routers.classes import router as classes_router
from routers.settings import router as settings_router
from routers.sessions import router as sessions_router
from routers.students import router as students_router
from routers.users import router as users_router
from routers.ws import router as ws_router


@asynccontextmanager
async def lifespan(app):
    seed_demo_data()
    yield


app = FastAPI(title="Face Attendance API", lifespan=lifespan)
ROOT_DIR = Path(__file__).resolve().parents[2]
FAVICON_PATH = ROOT_DIR / "frontend" / "public" / "favicon.svg"

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(dashboard_router)
app.include_router(settings_router)
app.include_router(users_router)
app.include_router(students_router)
app.include_router(classes_router)
app.include_router(sessions_router)
app.include_router(attendance_router)
app.include_router(ws_router)


@app.get("/")
async def root():
    return {"message": "Face Attendance API is running"}


@app.get("/favicon.ico", include_in_schema=False)
async def favicon():
    if FAVICON_PATH.exists():
        return FileResponse(FAVICON_PATH)
    return Response(status_code=204)
