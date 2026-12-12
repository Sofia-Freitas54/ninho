from fastapi import APIRouter, FastAPI
from sqlalchemy import text

from app.config import get_settings
from app.db import DbSession
from app.routers import auth

settings = get_settings()

app = FastAPI(title=settings.app_name)

api_v1 = APIRouter(prefix="/api/v1")


@api_v1.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@api_v1.get("/health/db")
def health_db(db: DbSession) -> dict[str, str]:
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "ok"}


api_v1.include_router(auth.router)
app.include_router(api_v1)
