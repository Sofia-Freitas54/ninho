from datetime import UTC, datetime, timedelta

import pytest
from pydantic import ValidationError
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import AuthToken, AuthTokenType, User
from app.schemas.user import UserCreate, UserOut


def _usuario(email: str = "Ana@Exemplo.com") -> User:
    return User(name="Ana", email=email, password_hash="hash-falso")


def test_usuario_novo_tem_padroes(db: Session) -> None:
    user = _usuario()
    db.add(user)
    db.flush()
    db.refresh(user)

    assert user.email == "ana@exemplo.com"
    assert user.must_change_password is True
    assert user.email_confirmed is False
    assert user.created_at is not None
    assert user.updated_at is not None


def test_email_e_unico_sem_diferenciar_maiusculas(db: Session) -> None:
    db.add(_usuario("ana@exemplo.com"))
    db.flush()
    db.add(_usuario("ANA@exemplo.com"))

    with pytest.raises(IntegrityError):
        db.flush()


def test_banco_recusa_email_com_maiuscula(db: Session) -> None:
    with pytest.raises(IntegrityError):
        db.execute(
            text(
                "INSERT INTO users (id, name, email, password_hash) "
                "VALUES (gen_random_uuid(), 'Ana', 'Ana@x.com', 'h')"
            )
        )


def test_token_pertence_ao_usuario_e_some_junto(db: Session) -> None:
    user = _usuario()
    user.tokens.append(
        AuthToken(
            type=AuthTokenType.CONFIRM_EMAIL,
            token_hash="abc123",
            expires_at=datetime.now(UTC) + timedelta(hours=24),
        )
    )
    db.add(user)
    db.flush()

    token = db.scalars(select(AuthToken)).one()
    assert token.type is AuthTokenType.CONFIRM_EMAIL
    assert token.used_at is None

    db.delete(user)
    db.flush()
    assert db.scalars(select(AuthToken)).all() == []


def test_user_out_nao_expoe_hash(db: Session) -> None:
    user = _usuario()
    db.add(user)
    db.flush()
    db.refresh(user)

    data = UserOut.model_validate(user).model_dump()

    assert "password_hash" not in data
    assert data["email"] == "ana@exemplo.com"
    assert data["email_confirmed"] is False


def test_user_create_normaliza_e_valida() -> None:
    dados = UserCreate(name="  Ana  ", email=" Ana@Exemplo.COM ")
    assert dados.name == "Ana"
    assert dados.email == "ana@exemplo.com"

    with pytest.raises(ValidationError):
        UserCreate(name="Ana", email="nao-e-email")
    with pytest.raises(ValidationError):
        UserCreate(name="   ", email="ana@exemplo.com")
