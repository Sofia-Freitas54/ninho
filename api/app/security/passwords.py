"""Senhas: hash com Argon2, senha provisória e regras da senha nova."""

import secrets
import string
from datetime import UTC, datetime, timedelta

from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher

_hasher = PasswordHash((Argon2Hasher(),))

# Sem caracteres que se confundem na leitura: 0/O/o, 1/l/I
_LETRAS = "".join(c for c in string.ascii_letters if c not in "OoIl")
_NUMEROS = "".join(c for c in string.digits if c not in "01")
TEMP_PASSWORD_ALPHABET = _LETRAS + _NUMEROS
TEMP_PASSWORD_LENGTH = 12
TEMP_PASSWORD_TTL = timedelta(hours=48)

NEW_PASSWORD_MIN_LENGTH = 8
NEW_PASSWORD_MAX_LENGTH = 128


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password, password_hash)
    except Exception:  # hash inválido ou de formato desconhecido
        return False


def generate_temp_password(length: int = TEMP_PASSWORD_LENGTH) -> str:
    """Senha provisória aleatória (secrets), sempre com pelo menos uma letra e um número."""
    while True:
        senha = "".join(secrets.choice(TEMP_PASSWORD_ALPHABET) for _ in range(length))
        if any(c.isalpha() for c in senha) and any(c.isdigit() for c in senha):
            return senha


def temp_password_expires_at(now: datetime | None = None) -> datetime:
    return (now or datetime.now(UTC)) + TEMP_PASSWORD_TTL


def is_temp_password_expired(expires_at: datetime | None, now: datetime | None = None) -> bool:
    if expires_at is None:
        return False
    return (now or datetime.now(UTC)) >= expires_at


def validate_new_password(new_password: str, temp_password: str | None = None) -> list[str]:
    """Confere as regras da senha nova. Devolve a lista de problemas (vazia se estiver ok)."""
    problemas: list[str] = []
    if len(new_password) < NEW_PASSWORD_MIN_LENGTH:
        problemas.append(f"A senha precisa ter pelo menos {NEW_PASSWORD_MIN_LENGTH} caracteres.")
    if len(new_password) > NEW_PASSWORD_MAX_LENGTH:
        problemas.append(f"A senha pode ter no máximo {NEW_PASSWORD_MAX_LENGTH} caracteres.")
    if not any(c.isalpha() for c in new_password):
        problemas.append("A senha precisa ter pelo menos uma letra.")
    if not any(c.isdigit() for c in new_password):
        problemas.append("A senha precisa ter pelo menos um número.")
    if temp_password is not None and new_password == temp_password:
        problemas.append("A senha nova precisa ser diferente da senha provisória.")
    return problemas
