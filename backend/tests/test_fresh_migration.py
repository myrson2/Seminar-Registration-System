from datetime import datetime
import os
from pathlib import Path
import pytest
from sqlalchemy import create_engine, inspect, select, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.orm import Session

from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
from app.core.config import get_settings
from app.models.event import Event
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.repositories import public as public_repo
from tests.support.db_guard import UnsafeTestDatabaseError, assert_test_database_url

BACKEND_DIR = Path(__file__).resolve().parents[1]


def _drop_all_including_alembic(engine: Engine) -> None:
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE IF EXISTS registrations"))
        conn.execute(text("DROP TABLE IF EXISTS events"))
        conn.execute(text("DROP TABLE IF EXISTS organizers"))
        conn.execute(text("DROP TABLE IF EXISTS alembic_version"))


def test_fresh_migration_guard_rejects_unsafe_urls() -> None:
    with pytest.raises(UnsafeTestDatabaseError):
        assert_test_database_url("mysql+pymysql://u:p@127.0.0.1:3306/seminar_registration")
    with pytest.raises(UnsafeTestDatabaseError):
        assert_test_database_url("mysql+pymysql://u:p@127.0.0.1:3306/production_db")
    with pytest.raises(UnsafeTestDatabaseError):
        assert_test_database_url("mysql+pymysql://u:p@127.0.0.1:3306/")


def test_fresh_mysql_upgrade_head_and_constraints(monkeypatch: pytest.MonkeyPatch) -> None:
    url = os.environ.get("TEST_DATABASE_URL", "").strip()
    if not url or not url.startswith("mysql"):
        pytest.skip("TEST_DATABASE_URL (MySQL) not set")

    assert_test_database_url(url)

    # Prevent cached Settings from using any previous DATABASE_URL
    get_settings.cache_clear()
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.setenv("CORS_ORIGINS", "http://127.0.0.1:5173")

    engine = create_engine(url)
    alembic_ini_path = BACKEND_DIR / "alembic.ini"
    config = Config(str(alembic_ini_path))
    config.attributes["configure_logger"] = False

    try:
        # Pre-clean database completely so alembic upgrade starts from empty schema
        _drop_all_including_alembic(engine)

        # Run migration to head
        command.upgrade(config, "head")

        # Assert single head '001'
        script = ScriptDirectory.from_config(config)
        assert script.get_heads() == ["001"]

        with engine.connect() as conn:
            alembic_rev = conn.scalar(text("SELECT version_num FROM alembic_version"))
            assert alembic_rev == "001"

        # Reflect tables and check constraints/columns
        inspector = inspect(engine)
        tables = set(inspector.get_table_names())
        assert {"organizers", "events", "registrations", "alembic_version"}.issubset(tables)

        reg_columns = {c["name"]: c for c in inspector.get_columns("registrations")}
        assert reg_columns["checked_in_at"]["nullable"] is True

        reg_indexes = inspector.get_indexes("registrations")
        qr_idx = next((i for i in reg_indexes if i["name"] == "ix_registrations_qr_token"), None)
        assert qr_idx is not None
        assert qr_idx["unique"] == 1 or qr_idx["unique"] is True

        # Test persistence operations with real constraints
        session = Session(engine)
        try:
            # 1. Successful insert
            org = Organizer(firebase_uid="uid_fresh_mig_1", email="fresh_mig_1@example.com")
            session.add(org)
            session.commit()

            ev = Event(
                organizer_id=org.id,
                slug="k7f2q9ab",
                title="Fresh Migration Seminar",
                location="Auditorium 1",
                starts_at=datetime(2026, 12, 10, 9, 0),
                ends_at=datetime(2026, 12, 10, 12, 0),
                capacity=10,
                status="open",
            )
            session.add(ev)
            session.commit()

            reg = Registration(
                event_id=ev.id,
                full_name="Fresh Attendee",
                email="fresh@example.com",
                contact_number="09170000000",
                qr_token="11111111-2222-4333-8444-555555555555",
                email_status="sent",
            )
            session.add(reg)
            session.commit()

            # 2. Duplicate qr_token constraint check (D3)
            dup_qr_reg = Registration(
                event_id=ev.id,
                full_name="Dup QR Attendee",
                email="fresh_other@example.com",
                contact_number="09170000001",
                qr_token="11111111-2222-4333-8444-555555555555",
                email_status="sent",
            )
            session.add(dup_qr_reg)
            with pytest.raises(IntegrityError):
                session.commit()
            session.rollback()

            # 3. Duplicate (event_id, email) constraint check (D3)
            dup_email_reg = Registration(
                event_id=ev.id,
                full_name="Dup Email Attendee",
                email="fresh@example.com",
                contact_number="09170000002",
                qr_token="22222222-3333-4444-8555-666666666666",
                email_status="sent",
            )
            session.add(dup_email_reg)
            with pytest.raises(IntegrityError):
                session.commit()
            session.rollback()

            # 4. Check constraint: capacity > 0 (D4)
            invalid_cap_ev = Event(
                organizer_id=org.id,
                slug="capzero1",
                title="Invalid Capacity Event",
                location="Room 0",
                starts_at=datetime(2026, 12, 10, 9, 0),
                ends_at=datetime(2026, 12, 10, 12, 0),
                capacity=0,
                status="open",
            )
            session.add(invalid_cap_ev)
            with pytest.raises((IntegrityError, DBAPIError)):
                session.commit()
            session.rollback()

            # 5. Exact-case slug lookup (D11)
            found_lower = public_repo.get_public_event_with_count(session, "k7f2q9ab")
            assert found_lower is not None
            assert found_lower[0] == "k7f2q9ab"

            found_upper = public_repo.get_public_event_with_count(session, "K7f2q9ab")
            assert found_upper is None

            # 6. Cascade delete: deleting Event deletes Registration (D2)
            session.delete(ev)
            session.commit()

            remaining_regs = session.scalars(
                select(Registration).where(Registration.event_id == ev.id)
            ).all()
            assert len(remaining_regs) == 0

        finally:
            session.close()

    finally:
        _drop_all_including_alembic(engine)
        engine.dispose()
        get_settings.cache_clear()
