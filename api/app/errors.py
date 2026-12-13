"""Erros da API com um código fixo, para o site e o app saberem o que mostrar.

Formato da resposta: {"detail": {"code": "email_not_confirmed", "message": "..."}}
"""

from fastapi import HTTPException, status


class ApiError(HTTPException):
    def __init__(self, status_code: int, code: str, message: str, **extra: object) -> None:
        super().__init__(
            status_code=status_code, detail={"code": code, "message": message, **extra}
        )


def bad_request(code: str, message: str, **extra: object) -> ApiError:
    return ApiError(status.HTTP_400_BAD_REQUEST, code, message, **extra)


def unauthorized(code: str, message: str) -> ApiError:
    error = ApiError(status.HTTP_401_UNAUTHORIZED, code, message)
    error.headers = {"WWW-Authenticate": "Bearer"}
    return error


def forbidden(code: str, message: str) -> ApiError:
    return ApiError(status.HTTP_403_FORBIDDEN, code, message)


def not_found(code: str, message: str) -> ApiError:
    return ApiError(status.HTTP_404_NOT_FOUND, code, message)


def conflict(code: str, message: str, **extra: object) -> ApiError:
    return ApiError(status.HTTP_409_CONFLICT, code, message, **extra)
