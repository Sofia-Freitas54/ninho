import pytest
from fastapi import APIRouter

from app.deps import ActiveUser
from app.main import app
from app.models import User
from tests.helpers import auth, change_password, login, register_and_confirm

EMAIL = "ana@exemplo.com"
NOVA = "casaNova2027"

# Rota só de teste que representa qualquer rota protegida comum (cômodos, itens...)
_rota_teste = APIRouter()


@_rota_teste.get("/api/v1/_teste/protegida")
def _protegida(user: ActiveUser) -> dict[str, str]:
    return {"ok": user.email}


@pytest.fixture(autouse=True, scope="module")
def _monta_rota_teste():  # noqa: ANN202
    app.include_router(_rota_teste)
    yield
    app.router.routes[:] = [
        r for r in app.router.routes if getattr(r, "path", "") != "/api/v1/_teste/protegida"
    ]


def _entrar(client, outbox) -> tuple[str, dict]:  # noqa: ANN001
    senha = register_and_confirm(client, outbox)
    return senha, login(client, EMAIL, senha).json()


def test_rotas_comuns_bloqueadas_ate_trocar_a_senha(client, outbox) -> None:
    _, tokens = _entrar(client, outbox)

    response = client.get("/api/v1/_teste/protegida", headers=auth(tokens["access_token"]))

    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "password_change_required"
    # /me continua liberado
    assert client.get("/api/v1/auth/me", headers=auth(tokens["access_token"])).status_code == 200


def test_trocar_senha_provisoria_libera_o_acesso(client, outbox) -> None:
    provisoria, tokens = _entrar(client, outbox)

    response = change_password(client, tokens["access_token"], provisoria, NOVA)

    assert response.status_code == 200
    novos = response.json()
    assert novos["must_change_password"] is False
    ok = client.get("/api/v1/_teste/protegida", headers=auth(novos["access_token"]))
    assert ok.status_code == 200
    # entra com a senha nova; a provisória não vale mais
    assert login(client, EMAIL, NOVA).status_code == 200
    assert login(client, EMAIL, provisoria).status_code == 401
    # aviso de segurança por e-mail
    assert "alterada" in outbox.last_to(EMAIL).subject


def test_trocar_senha_encerra_as_outras_sessoes(client, outbox) -> None:
    provisoria, tokens = _entrar(client, outbox)
    outra_sessao = login(client, EMAIL, provisoria).json()

    change_password(client, tokens["access_token"], provisoria, NOVA)

    for refresh in (tokens["refresh_token"], outra_sessao["refresh_token"]):
        r = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
        assert r.status_code == 401


def test_senha_atual_errada(client, outbox) -> None:
    _, tokens = _entrar(client, outbox)

    response = change_password(client, tokens["access_token"], "errada123", NOVA)

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "invalid_current_password"


@pytest.mark.parametrize("nova", ["curta1", "semnumeros", "12345678"])
def test_senha_nova_fraca(client, outbox, nova: str) -> None:
    provisoria, tokens = _entrar(client, outbox)

    response = change_password(client, tokens["access_token"], provisoria, nova)

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert detail["code"] == "weak_password"
    assert detail["problems"]


def test_senha_nova_igual_a_provisoria(client, outbox) -> None:
    provisoria, tokens = _entrar(client, outbox)

    response = change_password(client, tokens["access_token"], provisoria, provisoria)

    assert response.status_code == 400
    assert "provisória" in response.json()["detail"]["message"]


def test_troca_comum_nao_aceita_a_mesma_senha(client, db, outbox) -> None:  # noqa: ANN001
    provisoria, tokens = _entrar(client, outbox)
    novos = change_password(client, tokens["access_token"], provisoria, NOVA).json()

    response = change_password(client, novos["access_token"], NOVA, NOVA)

    assert response.status_code == 400
    assert "diferente da atual" in response.json()["detail"]["message"]
    assert db.query(User).filter_by(email=EMAIL).one().must_change_password is False


def test_trocar_senha_exige_login(client) -> None:
    response = client.post(
        "/api/v1/auth/change-password", json={"current_password": "a", "new_password": "b"}
    )

    assert response.status_code == 401
