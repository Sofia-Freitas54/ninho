from sqlalchemy import create_engine, text


def test_migracoes_aplicadas(migrated_database: str) -> None:
    engine = create_engine(migrated_database)
    with engine.connect() as conn:
        version = conn.execute(text("SELECT version_num FROM alembic_version")).scalar()
    engine.dispose()

    assert version is not None
