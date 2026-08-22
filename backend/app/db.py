from collections.abc import AsyncIterator
from functools import lru_cache
import os
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


def get_database_url() -> str:
    return normalize_async_database_url(os.getenv("DATABASE_URL", "postgresql+psycopg://postgres:password@localhost:5432/medx"))


def normalize_sqlite_url(url: str) -> str:
    for prefix in ("sqlite:///", "sqlite+aiosqlite:///"):
        if not url.startswith(prefix):
            continue
        path_value = url[len(prefix) :]
        if path_value == ":memory:":
            return f"{prefix}{path_value}"
        if path_value.startswith("/") or (len(path_value) >= 2 and path_value[1] == ":"):
            return f"{prefix}{path_value.replace(chr(92), '/')}"
        absolute = Path(path_value).resolve().as_posix()
        return f"{prefix}{absolute}"
    return url


def normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg://", 1)
    if url.startswith("postgresql://") and "+psycopg" not in url:
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return normalize_sqlite_url(url)


def normalize_async_database_url(url: str) -> str:
    normalized = normalize_database_url(url)
    if normalized.startswith("sqlite:///") and "+aiosqlite" not in normalized:
        return normalized.replace("sqlite:///", "sqlite+aiosqlite:///", 1)
    if normalized.startswith("sqlite://") and "+aiosqlite" not in normalized:
        return normalized.replace("sqlite://", "sqlite+aiosqlite://", 1)
    return normalized


def normalize_migration_database_url(url: str) -> str:
    """Return a synchronous SQLAlchemy URL suitable for Alembic migrations."""
    if url.startswith("sqlite+aiosqlite:///"):
        return normalize_sqlite_url(url.replace("sqlite+aiosqlite:///", "sqlite:///", 1))
    if url.startswith("sqlite+aiosqlite://"):
        return normalize_sqlite_url(url.replace("sqlite+aiosqlite://", "sqlite://", 1))
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg://", 1)
    if url.startswith("postgresql+asyncpg://"):
        return url.replace("postgresql+asyncpg://", "postgresql+psycopg://", 1)
    if url.startswith("postgresql://") and "+" not in url.split("://", 1)[0]:
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return normalize_sqlite_url(url)


@lru_cache(maxsize=1)
def get_session_factory() -> async_sessionmaker[AsyncSession]:
    engine = create_async_engine(get_database_url(), pool_pre_ping=True)
    return async_sessionmaker(engine, expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    session_factory = get_session_factory()
    async with session_factory() as session:
        yield session
