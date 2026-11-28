from datetime import datetime
import random
import pytest
from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.schemas.event import EventCreate, EventUpdate
from app.services import events as event_service


def test_create_event_service_and_slug_retry(db_session: Session) -> None:
    org = Organizer(firebase_uid="uid_svc", email="svc@example.com")
    db_session.add(org)
    db_session.commit()

    payload = EventCreate(
        title="Seminar on AI",
        description="A great talk",
        location="Main Hall",
        starts_at=datetime(2026, 12, 10, 9, 0),
        ends_at=datetime(2026, 12, 10, 11, 0),
        capacity=80,
    )

    # First event created with seeded RNG
    rng = random.Random(10)
    event, count = event_service.create_event(db_session, org.id, payload, rng=rng)
    assert event.id is not None
    assert event.slug is not None
    assert count == 0

    # Second event with same seed will collide once on slug, then succeed on retry
    rng_collide = random.Random(10)
    event2, count2 = event_service.create_event(db_session, org.id, payload, rng=rng_collide)
    assert event2.slug != event.slug


def test_create_event_slug_exhaustion(db_session: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    org = Organizer(firebase_uid="uid_svc_ex", email="ex@example.com")
    db_session.add(org)
    db_session.commit()

    payload = EventCreate(
        title="Seminar on AI",
        location="Main Hall",
        starts_at=datetime(2026, 12, 10, 9, 0),
        ends_at=datetime(2026, 12, 10, 11, 0),
        capacity=80,
    )

    class FixedRng:
        def choice(self, seq: str) -> str:
            return "A"

    fixed = FixedRng()
    # Create first with all 'A's
    event_service.create_event(db_session, org.id, payload, rng=fixed)

    # Next attempt with same fixed slug will exhaust all 10 retries
    with pytest.raises(DomainError) as exc_info:
        event_service.create_event(db_session, org.id, payload, rng=fixed)
    assert exc_info.value.code == "slug_generation_failed"


def test_update_event_capacity_rule(db_session: Session) -> None:
    org = Organizer(firebase_uid="uid_cap", email="cap@example.com")
    db_session.add(org)
    db_session.commit()

    payload = EventCreate(
        title="Seminar on Security",
        location="Room 2",
        starts_at=datetime(2026, 12, 10, 9, 0),
        ends_at=datetime(2026, 12, 10, 11, 0),
        capacity=50,
    )
    event, _ = event_service.create_event(db_session, org.id, payload)

    # Add 2 registrations
    r1 = Registration(
        event_id=event.id,
        full_name="P1",
        email="p1@example.com",
        contact_number="123",
        qr_token="qr-p1",
    )
    r2 = Registration(
        event_id=event.id,
        full_name="P2",
        email="p2@example.com",
        contact_number="124",
        qr_token="qr-p2",
    )
    db_session.add_all([r1, r2])
    db_session.commit()

    # Lowering capacity to 2 is OK
    updated, count = event_service.update_event(
        db_session, event.id, org.id, EventUpdate(capacity=2)
    )
    assert updated.capacity == 2
    assert count == 2

    # Lowering capacity below 2 raises capacity_below_registration_count
    with pytest.raises(DomainError) as exc_info:
        event_service.update_event(
            db_session, event.id, org.id, EventUpdate(capacity=1)
        )
    assert exc_info.value.code == "capacity_below_registration_count"
