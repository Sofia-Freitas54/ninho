"""Envio de e-mail: SMTP (Mailpit no desenvolvimento) ou Resend (entrega de verdade).

O backend vem de EMAIL_BACKEND no .env.

As rotas recebem um `EmailSender` pela dependência `get_email_sender` e chamam
`sender.send(...)` dentro de `BackgroundTasks`, para não travar a resposta.
Nos testes a dependência é trocada por uma caixa de saída em memória.
"""

import logging
import smtplib
from dataclasses import dataclass
from email.message import EmailMessage
from typing import Annotated, Protocol

import httpx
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


class ResendEmailSender:
    """Envia pela API HTTP do Resend (https://resend.com/docs/api-reference/emails/send-email).

    Falhas ficam registradas no log (sem a chave e sem o conteúdo) e não derrubam a rota:
    o envio roda depois da resposta, em BackgroundTasks.
    """

    def __init__(self, settings: Settings, client: httpx.Client | None = None) -> None:
        self.settings = settings
        self.client = client or httpx.Client(timeout=10)

    def payload(self, email: Email) -> dict[str, object]:
        return {
            "from": self.settings.mail_from,
            "to": [email.to],
            "subject": email.subject,
            "html": email.html,
            "text": email.text,
        }

    def send(self, email: Email) -> bool:
        try:
            response = self.client.post(
                self.settings.resend_api_url,
                json=self.payload(email),
                headers={"Authorization": f"Bearer {self.settings.resend_api_key}"},
            )
        except httpx.HTTPError as exc:
            logger.error(
                "Falha ao enviar e-mail pelo Resend (assunto: %s): %s",
                email.subject,
                type(exc).__name__,
            )
            return False
        if response.is_success:
            logger.info(
                "E-mail enviado pelo Resend (assunto: %s, id: %s)",
                email.subject,
                response.json().get("id"),
            )
            return True
        try:
            detail = response.json().get("message", "")
        except ValueError:
            detail = ""
        logger.error(
            "Resend recusou o e-mail (assunto: %s): HTTP %s %s",
            email.subject,
            response.status_code,
            detail[:300],
        )
        return False


def get_email_sender() -> EmailSender:
    settings = get_settings()
    if settings.email_backend == "resend":
        return ResendEmailSender(settings)
    return SmtpEmailSender(settings)


EmailSenderDep = Annotated[EmailSender, Depends(get_email_sender)]
