from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AuthToken, User
from app.schemas.auth import GENERIC_RESEND_MESSAGE
from app.security.passwords import verify_password
from app.security.tokens import hash_token
from tests.helpers import temp_password_from, token_from

EMAIL = "ana@exemplo.com"


def _cadastrar(client, outbox) -> str:
    client.post("/api/v1/auth/register", json={"name": "Ana", "email": EMAIL})
    return token_from(outbox.last_to(EMAIL), "/confirmar-email")


def _confirmar(client, token: str):  # noqa: ANN202
    return client.post("/api/v1/auth/confirm-email", json={"token": token})


def _user(db: Session) -> User:
    return db.scalar(select(User).where(User.email == EMAIL))


def test_confirmar_email(client, db: Session, outbox) -> None:
    token = _cadastrar(client, outbox)

    response = _confirmar(client, token)

    assert response.status_code == 200
    assert "confirmado" in response.json()["message"]
    assert _user(db).email_confirmed_at is not None


def test_token_so_vale_uma_vez(client, outbox) -> None:
    token = _cadastrar(client, outbox)
    _confirmar(client, token)

    response = _confirmar(client, token)

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "token_used"


def test_token_invalido(client) -> None:
    response = _confirmar(client, "token-que-nao-existe-123")

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "token_invalid"


def test_token_vencido(client, db: Session, outbox) -> None:
    token = _cadastrar(client, outbox)
    salvo = db.scalar(select(AuthToken).where(AuthToken.token_hash == hash_token(token)))
    salvo.expires_at = datetime.now(UTC) - timedelta(minutes=1)
    db.commit()

    response = _confirmar(client, token)

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "token_expired"
    assert _user(db).email_confirmed_at is None


def test_reenviar_gera_link_e_senha_novos(client, db: Session, outbox) -> None:
    antigo = _cadastrar(client, outbox)

    response = client.post("/api/v1/auth/resend-confirmation", json={"email": "ANA@exemplo.com"})

    assert response.status_code == 202
    assert response.json() == {"message": GENERIC_RESEND_MESSAGE}
    email = outbox.last_to(EMAIL)
    assert "novo link" in email.subject.lower()
    assert verify_password(temp_password_from(email), _user(db).password_hash)
    assert _confirmar(client, antigo).json()["detail"]["code"] == "token_used"
    assert _confirmar(client, token_from(email, "/confirmar-email")).status_code == 200


def test_reenviar_para_email_desconhecido_ou_confirmado_nao_envia(client, outbox) -> None:
    token = _cadastrar(client, outbox)
    _confirmar(client, token)
    enviados = len(outbox.sent)

    for email in (EMAIL, "ninguem@exemplo.com"):
        response = client.post("/api/v1/auth/resend-confirmation", json={"email": email})
        assert response.status_code == 202
        assert response.json() == {"message": GENERIC_RESEND_MESSAGE}
    assert len(outbox.sent) == enviados
