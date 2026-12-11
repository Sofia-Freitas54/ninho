"""Modelos do banco. Importe aqui cada modelo novo para o Alembic enxergar."""

from app.models.user import AuthToken, AuthTokenType, User

__all__ = ["AuthToken", "AuthTokenType", "User"]
