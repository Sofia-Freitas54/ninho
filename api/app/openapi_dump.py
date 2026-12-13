"""Grava o contrato OpenAPI da API num arquivo, sem precisar subir o servidor.

Uso: python -m app.openapi_dump ../web/src/api/openapi.json
O site gera os tipos TypeScript a partir dele (npm run gen:api).
"""

import json
import sys
from pathlib import Path

from app.main import app


def _as_js(value: object) -> object:
    """Escreve 9999.0 como 9999, igual ao JSON.stringify do site (o arquivo fica idêntico)."""
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, dict):
        return {k: _as_js(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_as_js(v) for v in value]
    return value


def dump(path: str) -> None:
    content = json.dumps(_as_js(app.openapi()), ensure_ascii=False, indent=2) + "\n"
    Path(path).write_text(content, encoding="utf-8")


if __name__ == "__main__":
    dump(sys.argv[1] if len(sys.argv) > 1 else "openapi.json")
