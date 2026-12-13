"""Logs da API sem senhas nem tokens.

O código nunca registra corpo de requisição; este filtro é uma segunda proteção caso
algum texto com `token=`, `password` ou `Bearer` chegue ao log.
"""

import logging
import re

_PATTERNS = [
    # Chave da API do Resend
    (re.compile(r"\bre_[A-Za-z0-9_]{8,}"), "re_***"),
    (re.compile(r"(token=)[^&\s\"']+", re.IGNORECASE), r"\1***"),
    (re.compile(r"(Bearer\s+)[A-Za-z0-9\-._~+/]+=*", re.IGNORECASE), r"\1***"),
    (
        re.compile(
            r"((?:password|senha|token|secret)\w*[\"']?\s*[:=]\s*[\"']?)[^\s,\"'}]+", re.IGNORECASE
        ),
        r"\1***",
    ),
]


def redact(text: str) -> str:
    for pattern, replacement in _PATTERNS:
        text = pattern.sub(replacement, text)
    return text


class RedactSecretsFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage()
        cleaned = redact(message)
        if cleaned != message:
            record.msg, record.args = cleaned, None
        return True


def setup_logging() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s [%(name)s] %(message)s")
    redact_filter = RedactSecretsFilter()
    for name in ("", "uvicorn", "uvicorn.access", "uvicorn.error", "app"):
        logger = logging.getLogger(name)
        logger.addFilter(redact_filter)
        for handler in logger.handlers:
            handler.addFilter(redact_filter)
