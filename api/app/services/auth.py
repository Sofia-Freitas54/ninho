"""Regras da autenticação. As rotas ficam finas e chamam estas funções."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import get_settings
from app.email.sender import Email
from app.email.templates import (
    password_changed_email,
    resend_confirmation_email,
    reset_password_email,
    welcome_email,
)
from app.errors import bad_request, conflict, forbidden, unauthorized
from app.models import AuthToken, AuthTokenType, User
from app.schemas.auth import TokenPairOut
from app.schemas.user import UserCreate
from app.security.jwt import create_access_token
from app.security.passwords import (
    generate_temp_password,
    hash_password,
    is_temp_password_expired,
    temp_password_expires_at,
    validate_new_password,
    verify_password,
)
from app.security.tokens import hash_token, new_token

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


def register(db: Session, data: UserCreate) -> Email:
    """Cadastro. Devolve o e-mail a enviar.

    - E-mail novo: cria a conta não confirmada e manda boas-vindas.
    - Já existe e não confirmou: reenvia link e senha provisória novos.
    - Já confirmado: 409 `email_already_registered`, para o site levar a pessoa a
      recuperar a senha. (Decisão de produto: isso revela que o e-mail tem conta; o limite
      de tentativas por e-mail e por IP continua valendo.)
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
        raise conflict("email_already_registered", "Já existe uma conta com este e-mail.")
    db.commit()
    return email


def consume_token(
    db: Session, token: str, token_type: AuthTokenType, *, mark_used: bool = True
) -> AuthToken:
    """Valida um token de uso único e (por padrão) marca como usado. Erros com código claro."""
    found = db.scalar(
        select(AuthToken).where(
            AuthToken.token_hash == hash_token(token), AuthToken.type == token_type
        )
    )
    if found is None:
        raise bad_request("token_invalid", "Este link não é válido.")
    if found.used_at is not None:
        raise bad_request("token_used", "Este link já foi usado.")
    if found.expires_at <= _now():
        raise bad_request("token_expired", "Este link expirou. Peça um novo.")
    if mark_used:
        found.used_at = _now()
    return found


def confirm_email(db: Session, token: str) -> None:
    found = consume_token(db, token, AuthTokenType.CONFIRM_EMAIL)
    if found.user.email_confirmed_at is None:
        found.user.email_confirmed_at = _now()
    db.commit()


def resend_confirmation(db: Session, email: str) -> Email | None:
    """Novo link e nova senha provisória, só para conta ainda não confirmada."""
    user = get_user_by_email(db, email)
    if user is None or user.email_confirmed_at is not None:
        return None
    message = send_confirmation(db, user, first_time=False)
    db.commit()
    return message


# Hash de uma senha qualquer, para o login levar o mesmo tempo quando o e-mail não existe
_DUMMY_HASH = hash_password("senha-que-ninguem-usa-1")


def issue_token_pair(db: Session, user: User) -> TokenPairOut:
    settings = get_settings()
    refresh = issue_token(
        db, user, AuthTokenType.REFRESH, timedelta(days=settings.refresh_token_days)
    )
    return TokenPairOut(
        access_token=create_access_token(user.id),
        refresh_token=refresh,
        expires_in=settings.access_token_minutes * 60,
        must_change_password=user.must_change_password,
    )


def login(db: Session, email: str, password: str) -> TokenPairOut:
    user = get_user_by_email(db, email)
    if user is None:
        verify_password(password, _DUMMY_HASH)
        raise unauthorized("invalid_credentials", "E-mail ou senha incorretos.")
    if not verify_password(password, user.password_hash):
        raise unauthorized("invalid_credentials", "E-mail ou senha incorretos.")
    if user.email_confirmed_at is None:
        raise forbidden(
            "email_not_confirmed", "Confirme seu e-mail pelo link que enviamos antes de entrar."
        )
    if user.must_change_password and is_temp_password_expired(user.temp_password_expires_at):
        raise forbidden(
            "temp_password_expired",
            "Sua senha provisória expirou. Peça um novo e-mail de confirmação.",
        )
    pair = issue_token_pair(db, user)
    db.commit()
    return pair


def revoke_refresh_tokens(db: Session, user: User) -> None:
    invalidate_tokens(db, user, AuthTokenType.REFRESH)


def refresh(db: Session, refresh_token: str) -> TokenPairOut:
    """Troca o refresh token por um par novo. O antigo deixa de valer (rotação).

    Se um refresh token já usado aparecer de novo, pode ter sido roubado:
    todas as sessões da pessoa são encerradas.
    """
    invalid = unauthorized("invalid_refresh_token", "Sua sessão expirou. Entre de novo.")
    found = db.scalar(
        select(AuthToken).where(
            AuthToken.token_hash == hash_token(refresh_token),
            AuthToken.type == AuthTokenType.REFRESH,
        )
    )
    if found is None:
        raise invalid
    if found.used_at is not None:
        revoke_refresh_tokens(db, found.user)
        db.commit()
        raise invalid
    if found.expires_at <= _now():
        raise invalid
    found.used_at = _now()
    pair = issue_token_pair(db, found.user)
    db.commit()
    return pair


def logout(db: Session, refresh_token: str) -> None:
    found = db.scalar(
        select(AuthToken).where(
            AuthToken.token_hash == hash_token(refresh_token),
            AuthToken.type == AuthTokenType.REFRESH,
            AuthToken.used_at.is_(None),
        )
    )
    if found is not None:
        found.used_at = _now()
        db.commit()


def set_new_password(db: Session, user: User, new_password: str) -> None:
    """Salva a senha nova e encerra todas as sessões abertas."""
    user.password_hash = hash_password(new_password)
    user.must_change_password = False
    user.temp_password_expires_at = None
    revoke_refresh_tokens(db, user)


def check_new_password(new_password: str, *, previous: str | None, is_temp: bool) -> None:
    problems = validate_new_password(new_password, temp_password=previous if is_temp else None)
    if not is_temp and previous is not None and new_password == previous:
        problems.append("A senha nova precisa ser diferente da atual.")
    if problems:
        raise bad_request("weak_password", " ".join(problems), problems=problems)


def change_password(
    db: Session, user: User, current_password: str, new_password: str
) -> tuple[TokenPairOut, Email]:
    """Troca a senha (obrigatório no primeiro acesso). Devolve um par de tokens novo."""
    if not verify_password(current_password, user.password_hash):
        raise bad_request("invalid_current_password", "A senha atual está incorreta.")
    check_new_password(new_password, previous=current_password, is_temp=user.must_change_password)
    set_new_password(db, user, new_password)
    pair = issue_token_pair(db, user)
    db.commit()
    return pair, password_changed_email(to=user.email, name=user.name)


def forgot_password(db: Session, email: str) -> Email | None:
    """Manda o link de redefinição (1 h). Só para contas com e-mail confirmado;
    quem ainda não confirmou usa o reenvio de confirmação."""
    user = get_user_by_email(db, email)
    if user is None or user.email_confirmed_at is None:
        return None
    invalidate_tokens(db, user, AuthTokenType.RESET_PASSWORD)
    token = issue_token(db, user, AuthTokenType.RESET_PASSWORD, RESET_PASSWORD_TTL)
    db.commit()
    return reset_password_email(
        to=user.email, name=user.name, reset_url=_link("/redefinir-senha", token)
    )


def reset_password(db: Session, token: str, new_password: str) -> Email:
    found = consume_token(db, token, AuthTokenType.RESET_PASSWORD, mark_used=False)
    user = found.user
    check_new_password(new_password, previous=None, is_temp=False)  # senha fraca não gasta o link
    set_new_password(db, user, new_password)
    invalidate_tokens(db, user, AuthTokenType.RESET_PASSWORD)
    db.commit()
    return password_changed_email(to=user.email, name=user.name)
