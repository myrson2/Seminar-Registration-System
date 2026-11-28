import os
from collections.abc import Generator
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
import app.models  # noqa: F401
from tests.support.db_guard import assert_test_database_url


def get_test_engine(url: str | None = None) -> Engine:
    """Create a guarded SQLAlchemy engine for testing.

    If url is passed or TEST_DATABASE_URL is set in os.environ,
    assert_test_database_url is enforced before engine creation.
    Otherwise, an in-memory SQLite engine with PRAGMA foreign_keys = ON is returned.
    """
    db_url = url or os.environ.get("TEST_DATABASE_URL")
    if db_url:
        assert_test_database_url(db_url)
        return create_engine(db_url)

    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.close()

    return engine


@pytest.fixture(scope="session")
def test_engine() -> Engine:
    return get_test_engine()


@pytest.fixture(scope="function")
def db_session(test_engine: Engine) -> Generator[Session, None, None]:
    Base.metadata.create_all(test_engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(test_engine)
