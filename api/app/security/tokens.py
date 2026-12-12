"""Tokens opacos de uso único (confirmação, redefinição, refresh).

O token vai para a pessoa (link ou resposta da API); no banco fica só o SHA-256 dele.
"""

import hashlib
import secrets


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def new_token() -> tuple[str, str]:
    """Gera um token aleatório. Devolve (token em texto, hash para salvar)."""
    token = secrets.token_urlsafe(32)
    return token, hash_token(token)
