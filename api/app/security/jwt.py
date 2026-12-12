"""Token de acesso (JWT curto, 15 min)."""

import uuid
from datetime import UTC, datetime, timedelta

import jwt

from app.config import get_settings


class InvalidAccessToken(Exception):
    pass


def create_access_token(user_id: uuid.UUID, now: datetime | None = None) -> str:
    s = get_settings()
    issued = now or datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "type": "access",
        "iat": issued,
        "exp": issued + timedelta(minutes=s.access_token_minutes),
    }
    return jwt.encode(payload, s.jwt_secret, algorithm=s.jwt_algorithm)


def decode_access_token(token: str) -> uuid.UUID:
    s = get_settings()
    try:
        payload = jwt.decode(
            token, s.jwt_secret, algorithms=[s.jwt_algorithm], options={"require": ["exp", "sub"]}
        )
        if payload.get("type") != "access":
            raise InvalidAccessToken
        return uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, ValueError) as exc:
        raise InvalidAccessToken from exc
