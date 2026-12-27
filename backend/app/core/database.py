from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import create_engine, event, make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


class Base(DeclarativeBase):
    pass


def utc_now() -> datetime:
    return datetime.now(UTC)


url = make_url(settings().sqlalchemy_url)
if url.get_backend_name() == "sqlite" and url.database not in (None, ":memory:"):
    Path(url.database).parent.mkdir(parents=True, exist_ok=True)

engine = create_engine(url, pool_pre_ping=True)

if url.get_backend_name() == "sqlite":
    @event.listens_for(engine, "connect")
    def configure_sqlite(connection, _record):
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA busy_timeout = 5000")


SessionLocal = sessionmaker(engine, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session
