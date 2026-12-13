# Ninho

App web para montar o enxoval de casa: itens por cômodo, valor estimado e real, link, prioridade e check de comprado.

Levantamento e plano: https://claude.ai/artifact/Lc7ULtwEdujdYFSsWyg4Pa
Linear: https://linear.app/fixrfam/project/enxoval-de-casa-35f60c716822

## Stack

| Parte         | Tecnologias                                                  |
| ------------- | ------------------------------------------------------------ |
| Front-end     | **TypeScript** (modo estrito), React, Vite, Tailwind CSS     |
| API           | Python 3.12, FastAPI, SQLAlchemy 2, Alembic                  |
| Banco         | PostgreSQL 16                                                |
| Ambiente      | Docker Compose                                               |
| Qualidade     | ESLint, Prettier, `tsc` (typecheck), pytest, Ruff            |

## Como rodar (passo a passo no Windows)

### 1. Pré-requisitos (só na primeira vez)

- **Docker Desktop**: https://www.docker.com/products/docker-desktop/
  Depois de instalar, abra o Docker Desktop e espere aparecer "Engine running".
- **Git**: https://git-scm.com/download/win

Você não precisa instalar Python nem Node: tudo roda dentro dos containers.

### 2. Abrir o terminal na pasta do projeto

Abra o PowerShell e entre na pasta:

```powershell
cd "C:\Sofii\My Projects\Ninho"
```

### 3. Criar o arquivo `.env` (só na primeira vez)

```powershell
Copy-Item .env.example .env
```

O `.env` guarda usuário e senha do banco de desenvolvimento. Ele não vai para o git.

### 4. Subir o projeto

```powershell
docker compose up -d --build
```

Na primeira vez demora alguns minutos (baixa as imagens e instala as dependências).
Para conferir se os três serviços estão de pé:

```powershell
docker compose ps
```

Deve aparecer `ninho-db-1` (healthy), `ninho-api-1` e `ninho-web-1`, todos `Up`.

### 5. Abrir no navegador

| O quê                    | URL                                 |
| ------------------------ | ----------------------------------- |
| App (front-end)          | http://localhost:5173               |
| API                      | http://localhost:8000               |
| Documentação da API      | http://localhost:8000/docs          |
| Health check da API      | http://localhost:8000/api/v1/health |
| Caixa de e-mails (Mailpit) | http://localhost:8025 |

Na página do app, o indicador deve mostrar **"API no ar"**.

Ao editar arquivos em `api/` ou `web/`, a API e a página recarregam sozinhas.

### 6. Ver os logs

```powershell
docker compose logs -f          # todos os serviços (Ctrl+C para sair)
docker compose logs -f api      # só a API
docker compose logs -f web      # só o front
```

### 7. Parar

```powershell
docker compose down
```

Os dados do banco ficam guardados no volume `pgdata` e voltam na próxima vez que você subir.

Para **apagar também os dados do banco** e começar do zero:

```powershell
docker compose down -v
```

## Banco de dados e migrações

A API aplica as migrações do banco (Alembic) sozinha toda vez que o container sobe. Para criar uma migração nova depois de mudar um modelo:

```powershell
docker compose exec api alembic revision --autogenerate -m "descreva a mudança"
docker compose exec api alembic upgrade head
```

Os testes usam um banco separado, `ninho_test`, criado automaticamente no mesmo Postgres. O banco de desenvolvimento não é tocado.

## Testes e verificações

Com o projeto rodando (passo 4):

```powershell
docker compose exec api pytest              # testes da API
docker compose exec api ruff check .        # lint da API
docker compose exec web npm run typecheck   # checagem de tipos do TypeScript
docker compose exec web npm run lint        # ESLint do front
docker compose exec web npm run format      # formata o front com Prettier
```

## Problemas comuns

**`failed to connect to the docker API` / `cannot find the file specified`**
O Docker Desktop está fechado. Abra o Docker Desktop, espere "Engine running" e rode o comando de novo.

**`port is already allocated` / `Bind for 0.0.0.0:5173 failed`**
Outro programa já usa a porta (5173, 8000 ou 5432; a 5432 costuma ser um PostgreSQL instalado no Windows).
Feche esse programa, ou veja quem usa a porta com:

```powershell
Get-NetTCPConnection -LocalPort 5432 | Select-Object OwningProcess
```

e depois troque a porta da esquerda em `docker-compose.yml` (por exemplo `"5433:5432"`).

**O indicador mostra "API fora do ar"**
Veja os logs da API com `docker compose logs api`. Se o `.env` estiver faltando, refaça o passo 3.

**Mudei `package.json` ou `pyproject.toml` e nada mudou**
Dependências novas pedem rebuild: `docker compose up -d --build`.
No front, se ainda assim faltar pacote: `docker compose down` e depois `docker compose up -d --build --renew-anon-volumes`.

## Tipos da API no site

Os tipos TypeScript do site saem do OpenAPI da API, para o site e o futuro app usarem o mesmo contrato. Depois de mudar uma rota ou um schema da API, com tudo no ar:

```powershell
docker compose exec web npm run gen:api
```

Isso atualiza `web/src/api/openapi.json` e `web/src/api/schema.d.ts` (não edite à mão). Use os tipos por `web/src/api/types.ts`. O CI falha se o contrato estiver desatualizado.

## Commits

O projeto usa [Conventional Commits](https://www.conventionalcommits.org/pt-br/), no formato `tipo(escopo): descrição no imperativo`, com o card no rodapé:

```
feat(api): adiciona CRUD de itens

Refs: NIN-9
```

Os tipos são `feat`, `fix`, `test`, `docs`, `refactor`, `style`, `perf`, `build`, `chore` e `ci`. Os detalhes estão em [CLAUDE.md](CLAUDE.md).

## Documentação

A documentação completa (design, telas, animações, sprints e modelo de dados) fica em `docs/`, feita com [Mintlify](https://mintlify.com). Para ver no navegador (precisa do Node instalado):

```powershell
cd docs
npm install
npm run dev
```

Abre em http://localhost:3000.

## Estrutura

```
api/   Python 3.12 + FastAPI (app/main.py, app/config.py, tests/)
web/   TypeScript + React + Vite + Tailwind (src/)
docs/  Documentação do projeto (Mintlify)
```

## E-mail em produção (Resend)

Em desenvolvimento os e-mails caem no Mailpit. Para chegarem de verdade na caixa da pessoa, a API usa o [Resend](https://resend.com) pela API HTTP.

1. Crie uma conta em https://resend.com.
2. Em **API Keys**, crie uma chave com permissão **Sending access** (só envio).
3. No seu `.env` local (nunca no git), coloque:

   ```bash
   EMAIL_BACKEND=resend
   RESEND_API_KEY=re_sua_chave_aqui
   MAIL_FROM=Ninho <onboarding@resend.dev>
   ```

4. Reinicie a API: `docker compose up -d api`.

Se `EMAIL_BACKEND=resend` estiver sem chave, a API não sobe e mostra o motivo no log.

> **Atenção:** Sem domínio verificado, o Resend só entrega para o **e-mail da própria conta do Resend**, com o remetente `onboarding@resend.dev`. Para mandar para qualquer pessoa, verifique um domínio em **Domains** no Resend (ele mostra os registros DNS de SPF e DKIM para colar no seu provedor de domínio) e troque o `MAIL_FROM` para um endereço desse domínio, por exemplo `Ninho <nao-responda@seudominio.com.br>`.

Se o Resend recusar um envio, a rota responde normalmente e a falha fica no log da API (`docker compose logs api`), sem a chave e sem o conteúdo do e-mail.
