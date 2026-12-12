import uuid
from datetime import UTC, datetime, timedelta

import jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import User
from app.security.jwt import create_access_token, decode_access_token
from tests.helpers import login, register_and_confirm, temp_password_from

EMAIL = "ana@exemplo.com"


def test_login_com_senha_provisoria_devolve_tokens(client, outbox) -> None:
    senha = register_and_confirm(client, outbox)

    response = login(client, "ANA@exemplo.com", senha)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 15 * 60
    assert body["must_change_password"] is True
    assert body["refresh_token"]
    payload = jwt.decode(body["access_token"], get_settings().jwt_secret, algorithms=["HS256"])
    assert payload["type"] == "access"
    assert payload["exp"] - payload["iat"] == 15 * 60


def test_login_com_senha_errada_ou_email_desconhecido(client, outbox) -> None:
    register_and_confirm(client, outbox)

    for email, senha in ((EMAIL, "errada123"), ("ninguem@exemplo.com", "qualquer1")):
        response = login(client, email, senha)
        assert response.status_code == 401
        assert response.json()["detail"]["code"] == "invalid_credentials"


def test_login_antes_de_confirmar_o_email(client, outbox) -> None:
    client.post("/api/v1/auth/register", json={"name": "Ana", "email": EMAIL})
    senha = temp_password_from(outbox.last_to(EMAIL))

    response = login(client, EMAIL, senha)

    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "email_not_confirmed"


def test_login_com_senha_provisoria_vencida(client, db: Session, outbox) -> None:
    senha = register_and_confirm(client, outbox)
    user = db.scalar(select(User).where(User.email == EMAIL))
    user.temp_password_expires_at = datetime.now(UTC) - timedelta(minutes=1)
    db.commit()

    response = login(client, EMAIL, senha)

    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "temp_password_expired"


def test_refresh_gira_o_token(client, outbox) -> None:
    senha = register_and_confirm(client, outbox)
    primeiro = login(client, EMAIL, senha).json()

    response = client.post(
        "/api/v1/auth/refresh", json={"refresh_token": primeiro["refresh_token"]}
    )

    assert response.status_code == 200
    segundo = response.json()
    assert segundo["refresh_token"] != primeiro["refresh_token"]
    assert decode_access_token(segundo["access_token"])


def test_refresh_reutilizado_encerra_todas_as_sessoes(client, outbox) -> None:
    senha = register_and_confirm(client, outbox)
    primeiro = login(client, EMAIL, senha).json()
    segundo = client.post(
        "/api/v1/auth/refresh", json={"refresh_token": primeiro["refresh_token"]}
    ).json()

    reuso = client.post("/api/v1/auth/refresh", json={"refresh_token": primeiro["refresh_token"]})

    assert reuso.status_code == 401
    assert reuso.json()["detail"]["code"] == "invalid_refresh_token"
    # o token novo também caiu, por segurança
    depois = client.post("/api/v1/auth/refresh", json={"refresh_token": segundo["refresh_token"]})
    assert depois.status_code == 401


def test_refresh_invalido(client) -> None:
    response = client.post("/api/v1/auth/refresh", json={"refresh_token": "nao-existe-1234"})

    assert response.status_code == 401


def test_logout_revoga_o_refresh(client, outbox) -> None:
    senha = register_and_confirm(client, outbox)
    tokens = login(client, EMAIL, senha).json()

    response = client.post("/api/v1/auth/logout", json={"refresh_token": tokens["refresh_token"]})

    assert response.status_code == 204
    depois = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert depois.status_code == 401
    # logout repetido não dá erro
    again = client.post("/api/v1/auth/logout", json={"refresh_token": tokens["refresh_token"]})
    assert again.status_code == 204


def test_jwt_vencido_ou_adulterado_e_recusado() -> None:
    import pytest

    from app.security.jwt import InvalidAccessToken

    user_id = uuid.uuid4()
    vencido = create_access_token(user_id, now=datetime.now(UTC) - timedelta(minutes=16))
    with pytest.raises(InvalidAccessToken):
        decode_access_token(vencido)

    valido = create_access_token(user_id)
    assert decode_access_token(valido) == user_id
    with pytest.raises(InvalidAccessToken):
        decode_access_token(valido[:-2] + "xx")


def test_producao_exige_jwt_secret_forte(monkeypatch) -> None:
    import pytest
    from pydantic import ValidationError

    from app.config import Settings

    monkeypatch.delenv("JWT_SECRET", raising=False)

    with pytest.raises(ValidationError):
        Settings(_env_file=None, environment="production")
    with pytest.raises(ValidationError):
        Settings(_env_file=None, environment="production", jwt_secret="curto")
    assert Settings(environment="production", jwt_secret="x" * 40).jwt_secret == "x" * 40
