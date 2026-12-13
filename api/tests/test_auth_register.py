from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AuthToken, AuthTokenType, User
from app.schemas.auth import GENERIC_REGISTER_MESSAGE
from app.security.passwords import verify_password
from app.security.tokens import hash_token
from tests.helpers import temp_password_from, token_from

URL = "/api/v1/auth/register"


def test_cadastro_cria_conta_nao_confirmada_e_manda_email(client, db: Session, outbox) -> None:
    response = client.post(URL, json={"name": "Ana Souza", "email": "Ana@Exemplo.com"})

    assert response.status_code == 202
    assert response.json() == {"message": GENERIC_REGISTER_MESSAGE}

    user = db.scalar(select(User).where(User.email == "ana@exemplo.com"))
    assert user is not None
    assert user.email_confirmed_at is None
    assert user.must_change_password is True
    assert user.temp_password_expires_at - datetime.now(UTC) > timedelta(hours=47)

    email = outbox.last_to("ana@exemplo.com")
    assert "confirme" in email.subject.lower()
    senha = temp_password_from(email)
    assert verify_password(senha, user.password_hash)
    assert senha not in user.password_hash

    token = token_from(email, "/confirmar-email")
    salvo = db.scalar(select(AuthToken).where(AuthToken.user_id == user.id))
    assert salvo.type is AuthTokenType.CONFIRM_EMAIL
    assert salvo.token_hash == hash_token(token)
    assert salvo.expires_at - datetime.now(UTC) > timedelta(hours=23)


def test_cadastro_repetido_sem_confirmar_reenvia_e_invalida_o_anterior(
    client, db: Session, outbox
) -> None:
    client.post(URL, json={"name": "Ana", "email": "ana@exemplo.com"})
    primeiro = outbox.last_to("ana@exemplo.com")

    response = client.post(URL, json={"name": "Outro Nome", "email": "ana@exemplo.com"})

    assert response.status_code == 202
    assert response.json() == {"message": GENERIC_REGISTER_MESSAGE}
    segundo = outbox.last_to("ana@exemplo.com")
    assert segundo is not primeiro
    assert "novo link" in segundo.subject.lower()

    user = db.scalar(select(User).where(User.email == "ana@exemplo.com"))
    assert user.name == "Ana"  # o cadastro repetido não muda o nome
    assert not verify_password(temp_password_from(primeiro), user.password_hash)
    assert verify_password(temp_password_from(segundo), user.password_hash)

    antigo = db.scalar(
        select(AuthToken).where(
            AuthToken.token_hash == hash_token(token_from(primeiro, "/confirmar-email"))
        )
    )
    assert antigo.used_at is not None


def test_cadastro_de_email_ja_confirmado_avisa_que_ja_tem_conta(
    client, db: Session, outbox
) -> None:
    client.post(URL, json={"name": "Ana", "email": "ana@exemplo.com"})
    user = db.scalar(select(User).where(User.email == "ana@exemplo.com"))
    user.email_confirmed_at = datetime.now(UTC)
    db.commit()
    hash_antes = user.password_hash
    enviados = len(outbox.sent)

    response = client.post(URL, json={"name": "Ana", "email": "ana@exemplo.com"})

    assert response.status_code == 409
    assert response.json()["detail"] == {
        "code": "email_already_registered",
        "message": "Já existe uma conta com este e-mail.",
    }
    assert len(outbox.sent) == enviados
    db.refresh(user)
    assert user.password_hash == hash_antes


def test_cadastro_valida_dados(client) -> None:
    assert client.post(URL, json={"name": "Ana", "email": "nao-e-email"}).status_code == 422
    assert client.post(URL, json={"name": " ", "email": "a@b.com"}).status_code == 422
    assert client.post(URL, json={"email": "a@b.com"}).status_code == 422
