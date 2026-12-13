import re
from urllib.parse import parse_qs, urlparse

from app.email.sender import Email


def token_from(email: Email, path: str) -> str:
    """Extrai o token do link (ex.: /confirmar-email?token=...) do e-mail em texto."""
    url = re.search(rf"https?://\S+{re.escape(path)}\?token=\S+", email.text)
    assert url, f"link {path} não encontrado no e-mail"
    return parse_qs(urlparse(url.group(0)).query)["token"][0]


def temp_password_from(email: Email) -> str:
    match = re.search(r"senha provisória: (\S+)", email.text)
    assert match, "senha provisória não encontrada no e-mail"
    return match.group(1)


def register_and_confirm(client, outbox, email: str = "ana@exemplo.com", name: str = "Ana") -> str:  # noqa: ANN001
    """Cadastra, confirma o e-mail e devolve a senha provisória."""
    client.post("/api/v1/auth/register", json={"name": name, "email": email})
    message = outbox.last_to(email)
    response = client.post(
        "/api/v1/auth/confirm-email", json={"token": token_from(message, "/confirmar-email")}
    )
    assert response.status_code == 200
    return temp_password_from(message)


def login(client, email: str, password: str):  # noqa: ANN001, ANN201
    return client.post("/api/v1/auth/login", json={"email": email, "password": password})


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def change_password(client, access_token: str, current: str, new: str):  # noqa: ANN001, ANN201
    return client.post(
        "/api/v1/auth/change-password",
        json={"current_password": current, "new_password": new},
        headers=auth(access_token),
    )


def active_user(client, outbox, email: str = "ana@exemplo.com", name: str = "Ana") -> dict:  # noqa: ANN001
    """Conta pronta para usar (confirmada e com senha definitiva). Devolve o header de login."""
    temp = register_and_confirm(client, outbox, email=email, name=name)
    first = login(client, email, temp).json()
    pair = change_password(client, first["access_token"], temp, "casaNova2027").json()
    return auth(pair["access_token"])
