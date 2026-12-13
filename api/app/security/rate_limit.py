"""Limite de tentativas em memória (janela deslizante).

Guarda os horários das últimas tentativas por chave (ex.: "login-falha:email:ana@x.com").
Funciona para uma instância da API; se um dia houver várias, trocar por Redis.
"""

import threading
import time
from collections import defaultdict, deque

from fastapi import Request, status

from app.errors import ApiError


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, key: str, window: float, now: float) -> deque[float]:
        hits = self._hits[key]
        while hits and hits[0] <= now - window:
            hits.popleft()
        return hits

    def retry_after(self, key: str, limit: int, window: float) -> int | None:
        """Segundos até liberar, se a chave já chegou ao limite; senão None."""
        now = time.monotonic()
        with self._lock:
            hits = self._prune(key, window, now)
            if len(hits) >= limit:
                return max(1, int(hits[0] + window - now) + 1)
        return None

    def add(self, key: str, window: float) -> None:
        now = time.monotonic()
        with self._lock:
            self._prune(key, window, now).append(now)

    def check_and_add(self, key: str, limit: int, window: float) -> None:
        wait = self.retry_after(key, limit, window)
        if wait is not None:
            raise too_many_requests(wait)
        self.add(key, window)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


def too_many_requests(retry_after: int) -> ApiError:
    error = ApiError(
        status.HTTP_429_TOO_MANY_REQUESTS,
        "too_many_requests",
        "Muitas tentativas. Espere um pouco e tente de novo.",
        retry_after=retry_after,
    )
    error.headers = {"Retry-After": str(retry_after)}
    return error


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "desconhecido"


limiter = RateLimiter()

# Limites
LOGIN_FAILURES_PER_EMAIL = (5, 60)  # 5 senhas erradas por minuto por e-mail
LOGIN_FAILURES_PER_IP = (20, 60)  # 20 por minuto por IP (várias pessoas na mesma rede)
EMAIL_ACTIONS_PER_EMAIL = (3, 15 * 60)  # cadastro, reenviar, esqueci: 3 a cada 15 min
EMAIL_ACTIONS_PER_IP = (10, 60)  # e 10 por minuto por IP
