from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import get_settings
from app.db import DbSession
from app.logging_config import setup_logging
from app.routers import auth, items, rooms, summary

settings = get_settings()
setup_logging()

app = FastAPI(title=settings.app_name)

# Só o site do Ninho pode chamar a API pelo navegador
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

api_v1 = APIRouter(prefix="/api/v1")


@api_v1.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@api_v1.get("/health/db")
def health_db(db: DbSession) -> dict[str, str]:
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "ok"}


api_v1.include_router(auth.router)
api_v1.include_router(rooms.router)
api_v1.include_router(items.router)
api_v1.include_router(summary.router)
app.include_router(api_v1)
