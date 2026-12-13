import json
import logging

import httpx
import pytest

from app.config import Settings
from app.email.sender import Email, ResendEmailSender, SmtpEmailSender, get_email_sender
from app.logging_config import redact

EMAIL = Email(to="ana@exemplo.com", subject="Olá", text="texto simples", html="<p>html</p>")
KEY = "re_testeFalso_1234567890"


def _settings(**extra) -> Settings:  # noqa: ANN003
    return Settings(
        _env_file=None,
        email_backend="resend",
        resend_api_key=KEY,
        mail_from="Ninho <onboarding@resend.dev>",
        **extra,
    )


def _sender(handler) -> ResendEmailSender:  # noqa: ANN001
    return ResendEmailSender(
        _settings(), client=httpx.Client(transport=httpx.MockTransport(handler))
    )


def test_envia_pela_api_do_resend() -> None:
    requests: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return httpx.Response(200, json={"id": "abc-123"})

    assert _sender(handler).send(EMAIL) is True

    request = requests[0]
    assert request.method == "POST"
    assert str(request.url) == "https://api.resend.com/emails"
    assert request.headers["Authorization"] == f"Bearer {KEY}"
    assert json.loads(request.content) == {
        "from": "Ninho <onboarding@resend.dev>",
        "to": ["ana@exemplo.com"],
        "subject": "Olá",
        "html": "<p>html</p>",
        "text": "texto simples",
    }


def test_recusa_do_resend_fica_no_log_sem_a_chave(caplog: pytest.LogCaptureFixture) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            403, json={"message": "You can only send testing emails to your own email address"}
        )

    with caplog.at_level(logging.ERROR):
        assert _sender(handler).send(EMAIL) is False

    assert "HTTP 403" in caplog.text
    assert "own email address" in caplog.text
    assert KEY not in caplog.text
    assert "texto simples" not in caplog.text


def test_falha_de_rede_nao_quebra(caplog: pytest.LogCaptureFixture) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectTimeout("sem rede", request=request)

    with caplog.at_level(logging.ERROR):
        assert _sender(handler).send(EMAIL) is False
    assert "ConnectTimeout" in caplog.text
    assert KEY not in caplog.text


def test_resend_sem_chave_nao_sobe() -> None:
    with pytest.raises(ValueError, match="RESEND_API_KEY"):
        Settings(_env_file=None, email_backend="resend", resend_api_key="  ")


def test_backend_escolhido_pelo_env(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.email import sender as sender_module

    monkeypatch.setattr(sender_module, "get_settings", lambda: _settings())
    assert isinstance(get_email_sender(), ResendEmailSender)
    monkeypatch.setattr(
        sender_module, "get_settings", lambda: Settings(_env_file=None, email_backend="smtp")
    )
    assert isinstance(get_email_sender(), SmtpEmailSender)


def test_log_esconde_chave_do_resend() -> None:
    assert redact(f"chave {KEY} vazou") == "chave re_*** vazou"
