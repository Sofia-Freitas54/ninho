from fastapi import APIRouter, BackgroundTasks, Response, status

from app.db import DbSession
from app.deps import CurrentUser
from app.email.sender import EmailSenderDep
from app.models import User
from app.schemas.auth import (
    EMAIL_CONFIRMED_MESSAGE,
    GENERIC_FORGOT_MESSAGE,
    GENERIC_REGISTER_MESSAGE,
    GENERIC_RESEND_MESSAGE,
    PASSWORD_RESET_MESSAGE,
    ChangePasswordIn,
    EmailIn,
    LoginIn,
    MessageOut,
    RefreshIn,
    ResetPasswordIn,
    TokenIn,
    TokenPairOut,
)
from app.schemas.user import UserCreate, UserOut
from app.services import auth as service

router = APIRouter(prefix="/auth", tags=["autenticação"])


@router.post("/register", status_code=status.HTTP_202_ACCEPTED, response_model=MessageOut)
def register(
    data: UserCreate, db: DbSession, sender: EmailSenderDep, background: BackgroundTasks
) -> MessageOut:
    """Cria a conta com nome e e-mail e envia o link de confirmação com a senha provisória.

    A resposta é sempre a mesma, exista ou não o e-mail, para não revelar quem tem conta.
    """
    email = service.register(db, data)
    if email is not None:
        background.add_task(sender.send, email)
    return MessageOut(message=GENERIC_REGISTER_MESSAGE)


@router.post("/confirm-email", response_model=MessageOut)
def confirm_email(data: TokenIn, db: DbSession) -> MessageOut:
    """Confirma o e-mail pelo token do link (uso único, vale 24 horas)."""
    service.confirm_email(db, data.token)
    return MessageOut(message=EMAIL_CONFIRMED_MESSAGE)


@router.post(
    "/resend-confirmation", status_code=status.HTTP_202_ACCEPTED, response_model=MessageOut
)
def resend_confirmation(
    data: EmailIn, db: DbSession, sender: EmailSenderDep, background: BackgroundTasks
) -> MessageOut:
    """Gera link e senha provisória novos e reenvia. Os anteriores deixam de valer."""
    email = service.resend_confirmation(db, data.email)
    if email is not None:
        background.add_task(sender.send, email)
    return MessageOut(message=GENERIC_RESEND_MESSAGE)


@router.post("/login", response_model=TokenPairOut)
def login(data: LoginIn, db: DbSession) -> TokenPairOut:
    """Entra com e-mail e senha. Devolve token de acesso (15 min) e refresh token (30 dias).

    Se `must_change_password` vier `true`, o site e o app devem abrir a tela de senha nova.
    """
    return service.login(db, data.email, data.password)


@router.post("/refresh", response_model=TokenPairOut)
def refresh(data: RefreshIn, db: DbSession) -> TokenPairOut:
    """Troca o refresh token por um par novo. O refresh token usado deixa de valer."""
    return service.refresh(db, data.refresh_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(data: RefreshIn, db: DbSession) -> Response:
    """Encerra a sessão: o refresh token deixa de valer."""
    service.logout(db, data.refresh_token)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> User:
    """Dados da pessoa logada. Funciona mesmo antes de trocar a senha provisória."""
    return user


@router.post("/change-password", response_model=TokenPairOut)
def change_password(
    data: ChangePasswordIn,
    user: CurrentUser,
    db: DbSession,
    sender: EmailSenderDep,
    background: BackgroundTasks,
) -> TokenPairOut:
    """Troca a senha. No primeiro acesso é obrigatório trocar a senha provisória.

    Encerra as outras sessões e devolve tokens novos para continuar logado.
    """
    pair, email = service.change_password(db, user, data.current_password, data.new_password)
    background.add_task(sender.send, email)
    return pair


@router.post("/forgot-password", status_code=status.HTTP_202_ACCEPTED, response_model=MessageOut)
def forgot_password(
    data: EmailIn, db: DbSession, sender: EmailSenderDep, background: BackgroundTasks
) -> MessageOut:
    """Manda por e-mail um link para criar uma senha nova (vale 1 hora). Resposta genérica."""
    email = service.forgot_password(db, data.email)
    if email is not None:
        background.add_task(sender.send, email)
    return MessageOut(message=GENERIC_FORGOT_MESSAGE)


@router.post("/reset-password", response_model=MessageOut)
def reset_password(
    data: ResetPasswordIn, db: DbSession, sender: EmailSenderDep, background: BackgroundTasks
) -> MessageOut:
    """Cria a senha nova pelo link do e-mail. Encerra todas as sessões abertas."""
    email = service.reset_password(db, data.token, data.new_password)
    background.add_task(sender.send, email)
    return MessageOut(message=PASSWORD_RESET_MESSAGE)
