from functools import lru_cache
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_JWT_SECRET = "dev-inseguro-troque-no-env"


class Settings(BaseSettings):
    """Configurações lidas das variáveis de ambiente (ou de um arquivo .env)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Ninho API"
    environment: str = "development"
    database_url: str = "postgresql+psycopg://ninho:ninho@localhost:5432/ninho"

    # E-mail: "smtp" (Mailpit no desenvolvimento e nos testes) ou "resend" (entrega de verdade)
    email_backend: Literal["smtp", "resend"] = "smtp"
    resend_api_key: str = ""
    resend_api_url: str = "https://api.resend.com/emails"
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_starttls: bool = False
    mail_from: str = "Ninho <nao-responda@ninho.local>"
    app_url: str = "http://localhost:5173"

    # Login (JWT de acesso curto + refresh token opaco com rotação)
    jwt_secret: str = DEV_JWT_SECRET
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 30

    # Endereços que podem chamar a API pelo navegador (separados por vírgula).
    # Vazio = só o APP_URL.
    cors_origins: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]
        return origins or [self.app_url.rstrip("/")]

    @model_validator(mode="after")
    def _segredo_obrigatorio_fora_do_dev(self) -> "Settings":
        if self.environment == "production" and (
            self.jwt_secret == DEV_JWT_SECRET or len(self.jwt_secret) < 32
        ):
            raise ValueError("Defina JWT_SECRET com pelo menos 32 caracteres aleatórios.")
        return self

    @model_validator(mode="after")
    def _chave_do_resend(self) -> "Settings":
        if self.email_backend == "resend" and not self.resend_api_key.strip():
            raise ValueError(
                "EMAIL_BACKEND=resend precisa de RESEND_API_KEY no .env. "
                "Crie a chave em https://resend.com/api-keys ou volte para EMAIL_BACKEND=smtp."
            )
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
