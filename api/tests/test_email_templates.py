from app.email.templates import (
    BOTAO,
    FUNDO,
    password_changed_email,
    resend_confirmation_email,
    reset_password_email,
    welcome_email,
)

URL = "http://localhost:5173/confirmar-email?token=abc&x=1"


def test_boas_vindas_tem_link_senha_e_prazos() -> None:
    email = welcome_email(
        to="ana@x.com", name="Ana Souza", confirm_url=URL, temp_password="Kp7mQ2xr9Hta"
    )

    assert email.to == "ana@x.com"
    assert "confirme" in email.subject.lower()
    for corpo in (email.text, email.html):
        assert "Kp7mQ2xr9Hta" in corpo
        assert "24 horas" in corpo and "48 horas" in corpo
        assert "Oi, Ana!" in corpo
    assert URL in email.text
    assert "token=abc&amp;x=1" in email.html  # link escapado no HTML
    assert FUNDO in email.html and BOTAO in email.html
    assert '<html lang="pt-BR">' in email.html


def test_nome_com_html_e_escapado() -> None:
    email = welcome_email(to="a@x.com", name="<script>", confirm_url=URL, temp_password="x")

    assert "<script>" not in email.html
    assert "&lt;script&gt;" in email.html


def test_reenvio_avisa_que_os_anteriores_nao_valem() -> None:
    email = resend_confirmation_email(
        to="a@x.com", name="Ana", confirm_url=URL, temp_password="Abc23456defg"
    )

    assert "Abc23456defg" in email.text
    assert "não valem mais" in email.text


def test_redefinir_senha_vale_1_hora() -> None:
    email = reset_password_email(
        to="a@x.com", name="Ana", reset_url="http://x/redefinir-senha?token=t"
    )

    assert "1 hora" in email.text and "1 hora" in email.html
    assert "http://x/redefinir-senha?token=t" in email.text


def test_senha_alterada_orienta_esqueci_a_senha() -> None:
    email = password_changed_email(to="a@x.com", name="Ana")

    assert "alterada" in email.subject
    assert "Esqueci minha senha" in email.text
