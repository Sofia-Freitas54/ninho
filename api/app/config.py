from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configurações lidas das variáveis de ambiente (ou de um arquivo .env)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Ninho API"
    environment: str = "development"
    database_url: str = "postgresql+psycopg://ninho:ninho@localhost:5432/ninho"


@lru_cache
def get_settings() -> Settings:
    return Settings()
