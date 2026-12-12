from email.message import EmailMessage

import pytest

from app.config import Settings
from app.email import sender as sender_module
from app.email.sender import Email, SmtpEmailSender

EMAIL = Email(to="ana@exemplo.com", subject="Olá", text="texto simples", html="<p>html</p>")


class FakeSMTP:
    instances: list["FakeSMTP"] = []

    def __init__(self, host: str, port: int, timeout: int) -> None:
        self.host, self.port = host, port
        self.sent: list[EmailMessage] = []
        self.started_tls = False
        self.logged_in: tuple[str, str] | None = None
        FakeSMTP.instances.append(self)

    def __enter__(self) -> "FakeSMTP":
        return self

    def __exit__(self, *args: object) -> None:
        pass

    def starttls(self) -> None:
        self.started_tls = True

    def login(self, user: str, password: str) -> None:
        self.logged_in = (user, password)

    def send_message(self, msg: EmailMessage) -> None:
        self.sent.append(msg)


@pytest.fixture(autouse=True)
def fake_smtp(monkeypatch: pytest.MonkeyPatch) -> None:
    FakeSMTP.instances = []
    monkeypatch.setattr(sender_module.smtplib, "SMTP", FakeSMTP)


def test_envia_texto_e_html_pelo_smtp_configurado() -> None:
    settings = Settings(smtp_host="mailpit", smtp_port=1025, mail_from="Ninho <n@ninho.local>")

    SmtpEmailSender(settings).send(EMAIL)

    smtp = FakeSMTP.instances[0]
    assert (smtp.host, smtp.port) == ("mailpit", 1025)
    assert not smtp.started_tls and smtp.logged_in is None
    msg = smtp.sent[0]
    assert msg["To"] == "ana@exemplo.com"
    assert msg["From"] == "Ninho <n@ninho.local>"
    assert msg["Subject"] == "Olá"
    tipos = [part.get_content_type() for part in msg.iter_parts()]
    assert tipos == ["text/plain", "text/html"]


def test_usa_starttls_e_login_quando_configurado() -> None:
    settings = Settings(smtp_starttls=True, smtp_user="u", smtp_password="p")

    SmtpEmailSender(settings).send(EMAIL)

    smtp = FakeSMTP.instances[0]
    assert smtp.started_tls
    assert smtp.logged_in == ("u", "p")
