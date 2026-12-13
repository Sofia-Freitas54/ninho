"""Prepara um banco só para os testes (ex.: ninho_test) no mesmo Postgres.

O banco é criado se não existir e recebe as migrações do Alembic antes dos testes.
"""

import os

from sqlalchemy.engine import make_url


def _test_database_url() -> str:
    explicit = os.environ.get("TEST_DATABASE_URL")
    if explicit:
        return explicit
    base = make_url(
        os.environ.get("DATABASE_URL", "postgresql+psycopg://ninho:ninho@localhost:5432/ninho")
    )
    return base.set(database=f"{base.database}_test").render_as_string(hide_password=False)


# Precisa vir antes de importar o app, porque o engine lê DATABASE_URL ao ser criado
TEST_DATABASE_URL = _test_database_url()
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
# Testes nunca mandam e-mail de verdade, mesmo com EMAIL_BACKEND=resend no .env local
os.environ["EMAIL_BACKEND"] = "smtp"

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.config import get_settings  # noqa: E402

get_settings.cache_clear()


def _create_database_if_missing(url: str) -> None:
    target = make_url(url)
    admin = create_engine(target.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        exists = conn.execute(
            text("SELECT 1 FROM pg_database WHERE datname = :name"), {"name": target.database}
        ).scalar()
        if not exists:
            conn.execute(text(f'CREATE DATABASE "{target.database}"'))
    admin.dispose()


def _alembic_config(url: str) -> Config:
    cfg = Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
    cfg.set_main_option("sqlalchemy.url", url)
    return cfg


@pytest.fixture(scope="session", autouse=True)
def migrated_database() -> str:
    _create_database_if_missing(TEST_DATABASE_URL)
    cfg = _alembic_config(TEST_DATABASE_URL)
    command.downgrade(cfg, "base")
    command.upgrade(cfg, "head")
    return TEST_DATABASE_URL


@pytest.fixture
def db() -> Session:
    """Sessão dentro de uma transação desfeita no fim de cada teste."""
    from app.db import engine

    connection = engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


class Outbox:
    """Caixa de saída em memória que substitui o SMTP nos testes."""

    def __init__(self) -> None:
        self.sent: list = []

    def send(self, email) -> None:  # noqa: ANN001
        self.sent.append(email)

    def last_to(self, address: str):  # noqa: ANN201
        return next(e for e in reversed(self.sent) if e.to == address)


@pytest.fixture(autouse=True)
def _reset_rate_limit() -> None:
    from app.security.rate_limit import limiter

    limiter.reset()


@pytest.fixture
def outbox() -> Outbox:
    return Outbox()


@pytest.fixture
def client(db: Session, outbox: Outbox):  # noqa: ANN201
    """Cliente HTTP usando a sessão de teste (desfeita no fim) e a caixa de saída falsa."""
    from fastapi.testclient import TestClient

    from app.db import get_db
    from app.email.sender import get_email_sender
    from app.main import app

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_email_sender] = lambda: outbox
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
