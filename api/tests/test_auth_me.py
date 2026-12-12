import uuid
from datetime import UTC, datetime, timedelta

from app.security.jwt import create_access_token
from tests.helpers import login, register_and_confirm

EMAIL = "ana@exemplo.com"


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_me_devolve_a_pessoa_logada_sem_hash(client, outbox) -> None:
    senha = register_and_confirm(client, outbox, name="Ana Souza")
    token = login(client, EMAIL, senha).json()["access_token"]

    response = client.get("/api/v1/auth/me", headers=_auth(token))

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Ana Souza"
    assert body["email"] == EMAIL
    assert body["email_confirmed"] is True
    assert body["must_change_password"] is True
    assert "password_hash" not in body


def test_me_sem_token(client) -> None:
    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "not_authenticated"
    assert response.headers["www-authenticate"] == "Bearer"


def test_me_com_token_invalido_vencido_ou_de_usuario_inexistente(client) -> None:
    vencido = create_access_token(uuid.uuid4(), now=datetime.now(UTC) - timedelta(hours=1))
    inexistente = create_access_token(uuid.uuid4())

    for token in ("abc.def.ghi", vencido, inexistente):
        response = client.get("/api/v1/auth/me", headers=_auth(token))
        assert response.status_code == 401
        assert response.json()["detail"]["code"] == "invalid_token"


def test_docs_tem_o_botao_authorize(client) -> None:
    schema = client.get("/openapi.json").json()

    assert schema["components"]["securitySchemes"]["HTTPBearer"]["scheme"] == "bearer"
    assert schema["paths"]["/api/v1/auth/me"]["get"]["security"] == [{"HTTPBearer": []}]
