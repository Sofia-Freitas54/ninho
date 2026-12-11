from fastapi import APIRouter, FastAPI

from app.config import get_settings

settings = get_settings()

app = FastAPI(title=settings.app_name)

api_v1 = APIRouter(prefix="/api/v1")


@api_v1.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(api_v1)
