from fastapi import APIRouter, BackgroundTasks, status

from app.db import DbSession
from app.email.sender import EmailSenderDep
from app.schemas.auth import (
    EMAIL_CONFIRMED_MESSAGE,
    GENERIC_REGISTER_MESSAGE,
    GENERIC_RESEND_MESSAGE,
    EmailIn,
    MessageOut,
    TokenIn,
)
from app.schemas.user import UserCreate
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
