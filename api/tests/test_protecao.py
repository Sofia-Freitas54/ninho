import logging

from app.config import Settings
from app.logging_config import redact
from tests.helpers import login, register_and_confirm, temp_password_from, token_from

EMAIL = "ana@exemplo.com"


def test_5_senhas_erradas_bloqueiam_o_login_por_1_minuto(client, outbox) -> None:
    senha = register_and_confirm(client, outbox)

    for _ in range(5):
        assert login(client, EMAIL, "errada123").status_code == 401
    bloqueado = login(client, EMAIL, senha)  # até a senha certa espera

    assert bloqueado.status_code == 429
    assert bloqueado.json()["detail"]["code"] == "too_many_requests"
    assert 1 <= int(bloqueado.headers["retry-after"]) <= 60


def test_login_certo_nao_conta_como_tentativa(client, outbox) -> None:
    senha = register_and_confirm(client, outbox)

    for _ in range(8):
        assert login(client, EMAIL, senha).status_code == 200


def test_limite_no_cadastro_por_email(client) -> None:
    for _ in range(3):
        r = client.post("/api/v1/auth/register", json={"name": "Ana", "email": EMAIL})
        assert r.status_code == 202

    r = client.post("/api/v1/auth/register", json={"name": "Ana", "email": EMAIL})
    assert r.status_code == 429


def test_limite_no_esqueci_a_senha_por_ip(client) -> None:
    for i in range(10):
        r = client.post("/api/v1/auth/forgot-password", json={"email": f"p{i}@exemplo.com"})
        assert r.status_code == 202

    r = client.post("/api/v1/auth/forgot-password", json={"email": "outra@exemplo.com"})
    assert r.status_code == 429


def test_cors_libera_so_o_site(client) -> None:
    def preflight(origin: str):  # noqa: ANN202
        return client.options(
            "/api/v1/auth/login",
            headers={"Origin": origin, "Access-Control-Request-Method": "POST"},
        )

    ok = preflight("http://localhost:5173")
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "access-control-allow-origin" not in preflight("https://site-estranho.com").headers


def test_cors_origins_configuravel() -> None:
    s = Settings(_env_file=None, cors_origins="https://ninho.app, https://www.ninho.app/")
    assert s.cors_origin_list == ["https://ninho.app", "https://www.ninho.app"]
    assert Settings(_env_file=None, app_url="http://x:5173/").cors_origin_list == ["http://x:5173"]


def test_logs_do_fluxo_nao_tem_senha_nem_token(client, outbox, caplog) -> None:
    caplog.set_level(logging.DEBUG)
    client.post("/api/v1/auth/register", json={"name": "Ana", "email": EMAIL})
    email = outbox.last_to(EMAIL)
    senha = temp_password_from(email)
    token = token_from(email, "/confirmar-email")
    client.post("/api/v1/auth/confirm-email", json={"token": token})
    tokens = login(client, EMAIL, senha).json()

    logs = caplog.text
    for segredo in (senha, token, tokens["access_token"], tokens["refresh_token"]):
        assert segredo not in logs


def test_filtro_esconde_segredos() -> None:
    assert redact("GET /confirmar-email?token=abc123 HTTP/1.1") == (
        "GET /confirmar-email?token=*** HTTP/1.1"
    )
    assert redact("Authorization: Bearer eyJ.abc.def") == "Authorization: Bearer ***"
    assert "s3nh4" not in redact('{"password": "s3nh4"}')
    assert "s3nh4" not in redact("new_password=s3nh4")
