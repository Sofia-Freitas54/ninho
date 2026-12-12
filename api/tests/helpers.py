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
