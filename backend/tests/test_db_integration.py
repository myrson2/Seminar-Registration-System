from datetime import datetime
import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Organizer, Event, Registration
from tests.support.db_fixtures import get_test_engine
from tests.support.db_guard import UnsafeTestDatabaseError


def _make_organizer(session: Session, firebase_uid: str = "firebase_user_1", email: str = "org1@example.com") -> Organizer:
    org = Organizer(firebase_uid=firebase_uid, email=email)
    session.add(org)
    session.commit()
    return org


def _make_event(
    session: Session,
    organizer_id: int,
    slug: str = "evnt1234",
    capacity: int = 50,
    status: str = "open",
) -> Event:
    event = Event(
        organizer_id=organizer_id,
        slug=slug,
        title="Integration Test Event",
        description="Event description for testing",
        location="Auditorium B",
        starts_at=datetime(2026, 12, 1, 9, 0, 0),
        ends_at=datetime(2026, 12, 1, 17, 0, 0),
        capacity=capacity,
        status=status,
    )
    session.add(event)
    session.commit()
    return event


def _make_registration(
    session: Session,
    event_id: int,
    email: str = "attendee@example.com",
    qr_token: str = "token_uuid_1234",
    email_status: str = "pending",
) -> Registration:
    reg = Registration(
        event_id=event_id,
        full_name="Jane Doe",
        email=email,
        contact_number="+1000000000",
        qr_token=qr_token,
        email_status=email_status,
    )
    session.add(reg)
    session.commit()
    return reg


class TestRelationalIntegrity:
    def test_duplicate_registration_event_email_raises_integrity_error(self, db_session: Session) -> None:
        org = _make_organizer(db_session)
        ev = _make_event(db_session, organizer_id=org.id)

        _make_registration(db_session, event_id=ev.id, email="repeat@example.com", qr_token="token_1")

        dup_reg = Registration(
            event_id=ev.id,
            full_name="Jane Duplicate",
            email="repeat@example.com",
            contact_number="+1000000001",
            qr_token="token_2",
            email_status="pending",
        )
        db_session.add(dup_reg)
        with pytest.raises(IntegrityError):
            db_session.commit()

    def test_event_capacity_positive_check_constraint_zero(self, db_session: Session) -> None:
        org = _make_organizer(db_session)
        invalid_event = Event(
            organizer_id=org.id,
            slug="zero0000",
            title="Zero Capacity Event",
            location="Room 1",
            starts_at=datetime(2026, 12, 1, 9, 0, 0),
            ends_at=datetime(2026, 12, 1, 10, 0, 0),
            capacity=0,
            status="open",
        )
        db_session.add(invalid_event)
        with pytest.raises(IntegrityError):
            db_session.commit()

    def test_event_capacity_positive_check_constraint_negative(self, db_session: Session) -> None:
        org = _make_organizer(db_session)
        invalid_event = Event(
            organizer_id=org.id,
            slug="neg00000",
            title="Negative Capacity Event",
            location="Room 1",
            starts_at=datetime(2026, 12, 1, 9, 0, 0),
            ends_at=datetime(2026, 12, 1, 10, 0, 0),
            capacity=-10,
            status="open",
        )
        db_session.add(invalid_event)
        with pytest.raises(IntegrityError):
            db_session.commit()

    def test_event_status_check_constraint_invalid(self, db_session: Session) -> None:
        org = _make_organizer(db_session)
        invalid_event = Event(
            organizer_id=org.id,
            slug="status01",
            title="Bad Status Event",
            location="Room 1",
            starts_at=datetime(2026, 12, 1, 9, 0, 0),
            ends_at=datetime(2026, 12, 1, 10, 0, 0),
            capacity=10,
            status="archived",
        )
        db_session.add(invalid_event)
        with pytest.raises(IntegrityError):
            db_session.commit()

    def test_registration_email_status_check_constraint_invalid(self, db_session: Session) -> None:
        org = _make_organizer(db_session)
        ev = _make_event(db_session, organizer_id=org.id)

        invalid_reg = Registration(
            event_id=ev.id,
            full_name="Bad Status Attendee",
            email="badstatus@example.com",
            contact_number="+1000000002",
            qr_token="token_bad_status",
            email_status="delivered",
        )
        db_session.add(invalid_reg)
        with pytest.raises(IntegrityError):
            db_session.commit()

    def test_event_deletion_cascades_registrations(self, db_session: Session) -> None:
        org = _make_organizer(db_session)
        ev = _make_event(db_session, organizer_id=org.id)

        _make_registration(db_session, event_id=ev.id, email="attendee1@example.com", qr_token="token_c1")
        _make_registration(db_session, event_id=ev.id, email="attendee2@example.com", qr_token="token_c2")

        assert db_session.query(Registration).filter_by(event_id=ev.id).count() == 2

        db_session.delete(ev)
        db_session.commit()

        assert db_session.query(Registration).filter_by(event_id=ev.id).count() == 0

    def test_database_level_foreign_key_cascade_on_raw_delete(self, db_session: Session) -> None:
        org = _make_organizer(db_session, firebase_uid="raw_del_org", email="raw@example.com")
        ev = _make_event(db_session, organizer_id=org.id, slug="rawdel01")

        _make_registration(db_session, event_id=ev.id, email="raw_att@example.com", qr_token="raw_token")

        event_id = ev.id
        # Execute raw DELETE to bypass ORM relationship cascading and verify DB-level FK ON DELETE CASCADE
        db_session.execute(text("DELETE FROM events WHERE id = :id"), {"id": event_id})
        db_session.commit()

        count = db_session.execute(
            text("SELECT COUNT(*) FROM registrations WHERE event_id = :id"), {"id": event_id}
        ).scalar()
        assert count == 0

    def test_duplicate_qr_token_raises_integrity_error(self, db_session: Session) -> None:
        org = _make_organizer(db_session, firebase_uid="qr_org", email="qr_org@example.com")
        ev1 = _make_event(db_session, organizer_id=org.id, slug="qr_ev1")
        ev2 = _make_event(db_session, organizer_id=org.id, slug="qr_ev2")

        _make_registration(db_session, event_id=ev1.id, email="att1@example.com", qr_token="shared_qr_token")

        dup_qr_reg = Registration(
            event_id=ev2.id,
            full_name="Duplicate QR Attendee",
            email="att2@example.com",
            contact_number="+1000000003",
            qr_token="shared_qr_token",
            email_status="pending",
        )
        db_session.add(dup_qr_reg)
        with pytest.raises(IntegrityError):
            db_session.commit()

    def test_duplicate_event_slug_raises_integrity_error(self, db_session: Session) -> None:
        org = _make_organizer(db_session, firebase_uid="slug_org", email="slug_org@example.com")
        _make_event(db_session, organizer_id=org.id, slug="dupslug1")

        dup_event = Event(
            organizer_id=org.id,
            slug="dupslug1",
            title="Duplicate Slug Event",
            location="Room 2",
            starts_at=datetime(2026, 12, 1, 9, 0, 0),
            ends_at=datetime(2026, 12, 1, 10, 0, 0),
            capacity=20,
            status="open",
        )
        db_session.add(dup_event)
        with pytest.raises(IntegrityError):
            db_session.commit()


class TestTestDatabaseGuardInFixtures:
    def test_get_test_engine_blocks_unsafe_url(self) -> None:
        with pytest.raises(UnsafeTestDatabaseError):
            get_test_engine("mysql+pymysql://root:pass@localhost:3306/production_db")
