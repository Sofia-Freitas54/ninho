from fastapi import APIRouter, BackgroundTasks, Request, Response, status

from app.db import DbSession
from app.deps import CurrentUser
from app.email.sender import EmailSenderDep
from app.errors import ApiError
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
from app.security.rate_limit import (
    EMAIL_ACTIONS_PER_EMAIL,
    EMAIL_ACTIONS_PER_IP,
    LOGIN_FAILURES_PER_EMAIL,
    LOGIN_FAILURES_PER_IP,
    client_ip,
    limiter,
    too_many_requests,
)
from app.services import auth as service

router = APIRouter(prefix="/auth", tags=["autenticação"])


def _limit_email_action(action: str, request: Request, email: str) -> None:
    """Cadastro, reenviar e esqueci a senha mandam e-mail: limita por e-mail e por IP."""
    limiter.check_and_add(f"{action}:ip:{client_ip(request)}", *EMAIL_ACTIONS_PER_IP)
    limiter.check_and_add(f"{action}:email:{email}", *EMAIL_ACTIONS_PER_EMAIL)


@router.post(
    "/register",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=MessageOut,
    responses={409: {"description": "`email_already_registered`: o e-mail já tem conta"}},
)
def register(
    data: UserCreate,
    request: Request,
    db: DbSession,
    sender: EmailSenderDep,
    background: BackgroundTasks,
) -> MessageOut:
    """Cria a conta com nome e e-mail e envia o link de confirmação com a senha provisória.

    E-mail novo ou ainda não confirmado: 202 (manda ou reenvia o link). E-mail com conta
    confirmada: 409 `email_already_registered`.
    """
    _limit_email_action("register", request, data.email)
    email = service.register(db, data)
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
    data: EmailIn,
    request: Request,
    db: DbSession,
    sender: EmailSenderDep,
    background: BackgroundTasks,
) -> MessageOut:
    """Gera link e senha provisória novos e reenvia. Os anteriores deixam de valer."""
    _limit_email_action("resend", request, data.email)
    email = service.resend_confirmation(db, data.email)
    if email is not None:
        background.add_task(sender.send, email)
    return MessageOut(message=GENERIC_RESEND_MESSAGE)


@router.post("/login", response_model=TokenPairOut)
def login(data: LoginIn, request: Request, db: DbSession) -> TokenPairOut:
    """Entra com e-mail e senha. Devolve token de acesso (15 min) e refresh token (30 dias).

    Se `must_change_password` vier `true`, o site e o app devem abrir a tela de senha nova.
    Depois de 5 senhas erradas em 1 minuto, responde 429 até a janela passar.
    """
    keys = (
        (f"login-falha:email:{data.email}", LOGIN_FAILURES_PER_EMAIL),
        (f"login-falha:ip:{client_ip(request)}", LOGIN_FAILURES_PER_IP),
    )
    for key, (limit, window) in keys:
        wait = limiter.retry_after(key, limit, window)
        if wait is not None:
            raise too_many_requests(wait)
    try:
        return service.login(db, data.email, data.password)
    except ApiError as error:
        if error.detail["code"] == "invalid_credentials":
            for key, (_, window) in keys:
                limiter.add(key, window)
        raise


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
    data: EmailIn,
    request: Request,
    db: DbSession,
    sender: EmailSenderDep,
    background: BackgroundTasks,
) -> MessageOut:
    """Manda por e-mail um link para criar uma senha nova (vale 1 hora). Resposta genérica."""
    _limit_email_action("forgot", request, data.email)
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
