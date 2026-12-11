# Ninho

App web para montar o enxoval de casa: itens por cômodo, valor estimado e real, link, prioridade e check de comprado.

Stack: React + TypeScript + Tailwind, Python + FastAPI, PostgreSQL, docker-compose.

Levantamento e plano: https://claude.ai/artifact/Lc7ULtwEdujdYFSsWyg4Pa
Linear: https://linear.app/fixrfam/project/enxoval-de-casa-35f60c716822

## Como rodar

Pré-requisito: Docker (Docker Desktop no Windows/macOS) aberto e rodando.

1. Copie as variáveis de ambiente:

   ```bash
   cp .env.example .env
   ```

   No PowerShell: `Copy-Item .env.example .env`

2. Suba tudo:

   ```bash
   docker compose up --build
   ```

3. Acesse:

   | O quê                   | URL                                  |
   | ----------------------- | ------------------------------------ |
   | Front-end (Vite)        | http://localhost:5173                |
   | API                     | http://localhost:8000                |
   | Documentação da API     | http://localhost:8000/docs           |
   | Health check            | http://localhost:8000/api/v1/health  |

   O front chama a API pelo proxy do Vite (`/api` → `http://api:8000`).
   Mudanças no código de `api/` e `web/` recarregam sozinhas.

## Comandos úteis

```bash
# Testes da API
docker compose exec api pytest

# Lint da API
docker compose exec api ruff check .

# Lint e formatação do front
docker compose exec web npm run lint
docker compose exec web npm run format:check

# Parar tudo (o banco fica salvo no volume pgdata)
docker compose down
```

## Estrutura

```
api/   Python 3.12 + FastAPI (app/main.py, app/config.py, tests/)
web/   React + TypeScript + Vite + Tailwind
docs/  Documentação do projeto
```
