from fastapi import APIRouter, BackgroundTasks, status

from app.db import DbSession
from app.email.sender import EmailSenderDep
from app.schemas.auth import GENERIC_REGISTER_MESSAGE, MessageOut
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
