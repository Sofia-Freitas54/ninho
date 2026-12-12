"""Dependências de autenticação para as rotas.

- `CurrentUser`: qualquer pessoa logada (token de acesso válido).
- Rotas novas (cômodos, itens) devem exigir login. Só `health` e `auth` ficam abertas.
"""

from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.db import DbSession
from app.errors import unauthorized
from app.models import User
from app.security.jwt import InvalidAccessToken, decode_access_token

# Mostra o botão "Authorize" no /docs: cole o access_token devolvido pelo login
bearer_scheme = HTTPBearer(
    auto_error=False,
    description="Token de acesso devolvido por POST /api/v1/auth/login.",
)


def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> User:
    if credentials is None:
        raise unauthorized("not_authenticated", "Entre na sua conta para continuar.")
    try:
        user_id = decode_access_token(credentials.credentials)
    except InvalidAccessToken:
        raise unauthorized("invalid_token", "Sua sessão expirou. Entre de novo.") from None
    user = db.get(User, user_id)
    if user is None:
        raise unauthorized("invalid_token", "Sua sessão expirou. Entre de novo.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
