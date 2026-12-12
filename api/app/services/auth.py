"""Regras da autenticação. As rotas ficam finas e chamam estas funções."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import get_settings
from app.email.sender import Email
from app.email.templates import resend_confirmation_email, welcome_email
from app.models import AuthToken, AuthTokenType, User
from app.schemas.user import UserCreate
from app.security.passwords import generate_temp_password, hash_password, temp_password_expires_at
from app.security.tokens import new_token

CONFIRM_EMAIL_TTL = timedelta(hours=24)
RESET_PASSWORD_TTL = timedelta(hours=1)


def _now() -> datetime:
    return datetime.now(UTC)


def _link(path: str, token: str) -> str:
    return f"{get_settings().app_url.rstrip('/')}{path}?token={token}"


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == email.strip().lower()))


def invalidate_tokens(db: Session, user: User, token_type: AuthTokenType) -> None:
    """Marca como usados todos os tokens ainda válidos daquele tipo."""
    db.execute(
        update(AuthToken)
        .where(
            AuthToken.user_id == user.id,
            AuthToken.type == token_type,
            AuthToken.used_at.is_(None),
        )
        .values(used_at=_now())
    )


def issue_token(db: Session, user: User, token_type: AuthTokenType, ttl: timedelta) -> str:
    token, token_hash = new_token()
    db.add(
        AuthToken(user_id=user.id, type=token_type, token_hash=token_hash, expires_at=_now() + ttl)
    )
    return token


def _reset_temp_password(user: User) -> str:
    temp_password = generate_temp_password()
    user.password_hash = hash_password(temp_password)
    user.must_change_password = True
    user.temp_password_expires_at = temp_password_expires_at()
    return temp_password


def send_confirmation(db: Session, user: User, *, first_time: bool) -> Email:
    """Gera senha provisória e link de confirmação novos (os anteriores deixam de valer)."""
    invalidate_tokens(db, user, AuthTokenType.CONFIRM_EMAIL)
    temp_password = _reset_temp_password(user)
    token = issue_token(db, user, AuthTokenType.CONFIRM_EMAIL, CONFIRM_EMAIL_TTL)
    build = welcome_email if first_time else resend_confirmation_email
    return build(
        to=user.email,
        name=user.name,
        confirm_url=_link("/confirmar-email", token),
        temp_password=temp_password,
    )


def register(db: Session, data: UserCreate) -> Email | None:
    """Cadastro. Devolve o e-mail a enviar, ou None quando não há nada a fazer.

    - E-mail novo: cria a conta não confirmada e manda boas-vindas.
    - Já existe e não confirmou: reenvia link e senha provisória novos.
    - Já confirmado: não faz nada (a resposta da rota é a mesma nos três casos).
    """
    user = get_user_by_email(db, data.email)
    if user is None:
        user = User(name=data.name, email=data.email, password_hash="")
        db.add(user)
        db.flush()
        email = send_confirmation(db, user, first_time=True)
    elif user.email_confirmed_at is None:
        email = send_confirmation(db, user, first_time=False)
    else:
        return None
    db.commit()
    return email
