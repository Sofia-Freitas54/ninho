"""Envio de e-mail por SMTP.

As rotas recebem um `EmailSender` pela dependência `get_email_sender` e chamam
`sender.send(...)` dentro de `BackgroundTasks`, para não travar a resposta.
Nos testes a dependência é trocada por uma caixa de saída em memória.
"""

import logging
import smtplib
from dataclasses import dataclass
from email.message import EmailMessage
from typing import Annotated, Protocol

from fastapi import Depends

from app.config import Settings, get_settings

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Email:
    to: str
    subject: str
    text: str
    html: str


class EmailSender(Protocol):
    def send(self, email: Email) -> None: ...


class SmtpEmailSender:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def build_message(self, email: Email) -> EmailMessage:
        msg = EmailMessage()
        msg["From"] = self.settings.mail_from
        msg["To"] = email.to
        msg["Subject"] = email.subject
        msg.set_content(email.text)
        msg.add_alternative(email.html, subtype="html")
        return msg

    def send(self, email: Email) -> None:
        s = self.settings
        try:
            with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=10) as smtp:
                if s.smtp_starttls:
                    smtp.starttls()
                if s.smtp_user:
                    smtp.login(s.smtp_user, s.smtp_password)
                smtp.send_message(self.build_message(email))
        except (OSError, smtplib.SMTPException):
            # Sem o endereço completo e sem o conteúdo no log: pode ter senha provisória
            logger.exception("Falha ao enviar e-mail (assunto: %s)", email.subject)
            raise
        logger.info("E-mail enviado (assunto: %s)", email.subject)


def get_email_sender() -> EmailSender:
    return SmtpEmailSender(get_settings())


EmailSenderDep = Annotated[EmailSender, Depends(get_email_sender)]
