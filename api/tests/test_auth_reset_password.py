from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AuthToken
from app.schemas.auth import GENERIC_FORGOT_MESSAGE
from app.security.tokens import hash_token
from tests.helpers import login, register_and_confirm, token_from

EMAIL = "ana@exemplo.com"
NOVA = "outraCasa2028"


def _esqueci(client, email: str = EMAIL):  # noqa: ANN001, ANN202
    return client.post("/api/v1/auth/forgot-password", json={"email": email})


def _redefinir(client, token: str, senha: str = NOVA):  # noqa: ANN001, ANN202
    return client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": senha})


def test_esqueci_e_redefinir_senha(client, outbox) -> None:
    provisoria = register_and_confirm(client, outbox)
    sessao = login(client, EMAIL, provisoria).json()

    response = _esqueci(client, "ANA@exemplo.com")
    assert response.status_code == 202
    assert response.json() == {"message": GENERIC_FORGOT_MESSAGE}
    token = token_from(outbox.last_to(EMAIL), "/redefinir-senha")

    response = _redefinir(client, token)

    assert response.status_code == 200
    entrou = login(client, EMAIL, NOVA)
    assert entrou.status_code == 200
    assert entrou.json()["must_change_password"] is False
    assert login(client, EMAIL, provisoria).status_code == 401
    assert "alterada" in outbox.last_to(EMAIL).subject
    # sessões antigas caem
    r = client.post("/api/v1/auth/refresh", json={"refresh_token": sessao["refresh_token"]})
    assert r.status_code == 401


def test_link_de_redefinicao_vale_uma_vez_e_1_hora(client, db: Session, outbox) -> None:
    register_and_confirm(client, outbox)
    _esqueci(client)
    token = token_from(outbox.last_to(EMAIL), "/redefinir-senha")
    salvo = db.scalar(select(AuthToken).where(AuthToken.token_hash == hash_token(token)))
    assert timedelta(minutes=59) < salvo.expires_at - datetime.now(UTC) <= timedelta(hours=1)

    assert _redefinir(client, token).status_code == 200
    assert _redefinir(client, token, "maisUma2029").json()["detail"]["code"] == "token_used"


def test_link_vencido(client, db: Session, outbox) -> None:
    register_and_confirm(client, outbox)
    _esqueci(client)
    token = token_from(outbox.last_to(EMAIL), "/redefinir-senha")
    salvo = db.scalar(select(AuthToken).where(AuthToken.token_hash == hash_token(token)))
    salvo.expires_at = datetime.now(UTC) - timedelta(seconds=1)
    db.commit()

    assert _redefinir(client, token).json()["detail"]["code"] == "token_expired"


def test_pedir_de_novo_invalida_o_link_anterior(client, outbox) -> None:
    register_and_confirm(client, outbox)
    _esqueci(client)
    primeiro = token_from(outbox.last_to(EMAIL), "/redefinir-senha")
    _esqueci(client)
    segundo = token_from(outbox.last_to(EMAIL), "/redefinir-senha")

    assert _redefinir(client, primeiro).json()["detail"]["code"] == "token_used"
    assert _redefinir(client, segundo).status_code == 200


def test_senha_fraca_nao_gasta_o_link(client, outbox) -> None:
    register_and_confirm(client, outbox)
    _esqueci(client)
    token = token_from(outbox.last_to(EMAIL), "/redefinir-senha")

    fraca = _redefinir(client, token, "fraca")
    assert fraca.status_code == 400
    assert fraca.json()["detail"]["code"] == "weak_password"
    assert _redefinir(client, token).status_code == 200


def test_esqueci_para_email_desconhecido_ou_nao_confirmado_nao_envia(client, outbox) -> None:
    client.post("/api/v1/auth/register", json={"name": "Bia", "email": "bia@exemplo.com"})
    enviados = len(outbox.sent)

    for email in ("bia@exemplo.com", "ninguem@exemplo.com"):
        response = _esqueci(client, email)
        assert response.status_code == 202
        assert response.json() == {"message": GENERIC_FORGOT_MESSAGE}
    assert len(outbox.sent) == enviados
