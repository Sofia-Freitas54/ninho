# Ninho: regras do repositório

App de enxoval de casa. API em `api/` (FastAPI + Postgres), site em `web/` (React + Vite), docs em `docs/` (Mintlify). Veja o README para rodar.

## Commits: Conventional Commits

Formato: `tipo(escopo): descrição`, com a descrição no imperativo, em pt-BR e começando com letra minúscula.

- Tipos: `feat`, `fix`, `test`, `docs`, `refactor`, `style`, `perf`, `build`, `chore`, `ci`
- Escopos comuns: `api`, `web`, `docs`, `ci`, `db`. Use o escopo quando ajudar; ele pode faltar
- Rodapé com o card do Linear: `Refs: NIN-10`
- Corpo opcional com o porquê e os detalhes, em linhas de até 72 caracteres
- Não reescreva histórico que já foi enviado

## Branches, PRs e aprovação

- Nada de commit direto na `main`. Cada card ou feature ganha a sua branch (`feat/nin-74-ja-temos`, `fix/nin-80-...`), com commits pequenos e um PR para a `main`
- Quando o trabalho de vários cards mexe nos mesmos arquivos, use branches empilhadas: cada uma sai da anterior e o PR aponta para ela
- Cada commit diz no corpo, em tópicos, o que foi feito nele
- **Antes de qualquer commit ou push, a Sofia testa e aprova.** Deixe as mudanças sem commit, com a API e o site rodando, explique o que mudou e como testar, e espere o "pode commitar" dela

Exemplos:

```
feat(api): adiciona CRUD de itens com filtros

Refs: NIN-9
```

```
fix(web): espera a tela renderizar no teste do cadastro
```

## Outras regras

- Segredos (JWT_SECRET, RESEND_API_KEY, senhas) só no `.env` local, que não vai para o git. O `.env.example` leva só valores de exemplo
- Antes de enviar, rode as verificações do README (ruff, alembic check, pytest, typecheck, lint, prettier, vitest)
- Dinheiro sempre em `decimal(12,2)`, nunca float
- Toda consulta de cômodos e itens filtra pelo usuário logado (`app/services/ownership.py`)
