from backend.app.db import normalize_async_database_url, normalize_migration_database_url


def test_demo_runtime_sqlite_uses_async_driver():
    url = normalize_async_database_url("sqlite:///./medx-demo.sqlite3")

    assert url.startswith("sqlite+aiosqlite:///")
    assert url.endswith("/medx-demo.sqlite3")


def test_alembic_can_derive_sync_sqlite_from_runtime_url():
    url = normalize_migration_database_url("sqlite+aiosqlite:///./medx-demo.sqlite3")

    assert url.startswith("sqlite:///")
    assert "+aiosqlite" not in url
    assert url.endswith("/medx-demo.sqlite3")


def test_alembic_can_derive_sync_postgres_from_async_driver():
    url = normalize_migration_database_url("postgresql+asyncpg://user:pass@localhost:5432/medx")

    assert url == "postgresql+psycopg://user:pass@localhost:5432/medx"


def test_production_default_remains_postgresql():
    runtime_url = normalize_async_database_url("postgresql://user:pass@localhost:5432/medx")
    migration_url = normalize_migration_database_url("postgresql://user:pass@localhost:5432/medx")

    assert runtime_url == "postgresql+psycopg://user:pass@localhost:5432/medx"
    assert migration_url == "postgresql+psycopg://user:pass@localhost:5432/medx"
