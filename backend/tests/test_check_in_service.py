from datetime import datetime, timezone
import pytest
from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.models.event import Event
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.repositories import check_in as check_in_repo
from app.services import check_in as check_in_service

TOKEN_VALID = "3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b"
TOKEN_OTHER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"
TOKEN_UNKNOWN = "99999999-9999-4999-8999-999999999999"


def _seed_events_and_attendees(db_session: Session) -> dict:
    org1 = Organizer(firebase_uid="uid_org_1", email="org1@example.com")
    org2 = Organizer(firebase_uid="uid_org_2", email="org2@example.com")
    db_session.add_all([org1, org2])
    db_session.commit()

    ev1 = Event(
        organizer_id=org1.id,
        slug="event001",
        title="AI Workshop",
        location="Room A",
        starts_at=datetime(2026, 12, 1, 10, 0, 0),
        ends_at=datetime(2026, 12, 1, 12, 0, 0),
        capacity=50,
        status="open",
    )
    ev2 = Event(
        organizer_id=org1.id,
        slug="event002",
        title="Data Science Colloquium",
        location="Room B",
        starts_at=datetime(2026, 12, 2, 14, 0, 0),
        ends_at=datetime(2026, 12, 2, 16, 0, 0),
        capacity=30,
        status="open",
    )
    ev_closed = Event(
        organizer_id=org1.id,
        slug="event003",
        title="Closed Event",
        location="Room C",
        starts_at=datetime(2026, 12, 3, 10, 0, 0),
        ends_at=datetime(2026, 12, 3, 12, 0, 0),
        capacity=20,
        status="closed",
    )
    db_session.add_all([ev1, ev2, ev_closed])
    db_session.commit()

    reg1 = Registration(
        event_id=ev1.id,
        full_name="Bob Brown",
        email="bob@example.com",
        contact_number="09170000002",
        qr_token=TOKEN_VALID,
        email_status="sent",
    )
    reg2 = Registration(
        event_id=ev2.id,
        full_name="Charlie Green",
        email="charlie@example.com",
        contact_number="09170000003",
        qr_token=TOKEN_OTHER,
        email_status="sent",
    )
    reg_closed = Registration(
        event_id=ev_closed.id,
        full_name="Diana Prince",
        email="diana@example.com",
        contact_number="09170000004",
        qr_token="44444444-4444-4444-8444-444444444444",
        email_status="sent",
    )
    db_session.add_all([reg1, reg2, reg_closed])
    db_session.commit()

    return {
        "org1": org1,
        "org2": org2,
        "ev1": ev1,
        "ev2": ev2,
        "ev_closed": ev_closed,
        "reg1": reg1,
        "reg2": reg2,
        "reg_closed": reg_closed,
    }


def test_check_in_ownership_checked_before_token_lookup(
    db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    data = _seed_events_and_attendees(db_session)

    # If organizer 2 tries to check in for event 1 (owned by organizer 1)
    # it must fail with event_not_found before querying get_registration_by_token
    token_lookup_called = False

    def spy_get_token(*args, **kwargs):
        nonlocal token_lookup_called
        token_lookup_called = True
        return None

    monkeypatch.setattr(check_in_repo, "get_registration_by_token", spy_get_token)

    with pytest.raises(DomainError) as exc_info:
        check_in_service.check_in_attendee(
            db_session,
            event_id=data["ev1"].id,
            organizer_id=data["org2"].id,
            token=TOKEN_VALID,
        )
    assert exc_info.value.code == "event_not_found"
    assert token_lookup_called is False


def test_check_in_unknown_token_raises_not_found(db_session: Session) -> None:
    data = _seed_events_and_attendees(db_session)

    with pytest.raises(DomainError) as exc_info:
        check_in_service.check_in_attendee(
            db_session,
            event_id=data["ev1"].id,
            organizer_id=data["org1"].id,
            token=TOKEN_UNKNOWN,
        )
    assert exc_info.value.code == "not_found"
    assert exc_info.value.message == "QR token not found"


def test_check_in_wrong_event_raises_wrong_event(db_session: Session) -> None:
    data = _seed_events_and_attendees(db_session)

    # TOKEN_OTHER belongs to ev2, but we submit it against ev1
    with pytest.raises(DomainError) as exc_info:
        check_in_service.check_in_attendee(
            db_session,
            event_id=data["ev1"].id,
            organizer_id=data["org1"].id,
            token=TOKEN_OTHER,
        )
    assert exc_info.value.code == "wrong_event"
    assert exc_info.value.message == "QR token belongs to another event"

    # Verify reg2 checked_in_at was not touched
    db_session.refresh(data["reg2"])
    assert data["reg2"].checked_in_at is None


def test_check_in_success_first_scan_and_microsecond_normalization(db_session: Session) -> None:
    data = _seed_events_and_attendees(db_session)

    fixed_now_with_ms = datetime(2026, 12, 1, 10, 15, 30, 789123)
    expected_normalized = datetime(2026, 12, 1, 10, 15, 30, 0)

    result = check_in_service.check_in_attendee(
        db_session,
        event_id=data["ev1"].id,
        organizer_id=data["org1"].id,
        token=TOKEN_VALID,
        now=fixed_now_with_ms,
    )

    assert result.result == "checked_in"
    assert result.checked_in_at == expected_normalized
    assert result.attendee.full_name == "Bob Brown"
    assert result.attendee.email == "bob@example.com"
    assert result.attendee.checked_in_at == expected_normalized
    assert "qr_token" not in result.model_dump()

    db_session.refresh(data["reg1"])
    assert data["reg1"].checked_in_at == expected_normalized


def test_check_in_repeat_scan_returns_already_checked_in(db_session: Session) -> None:
    data = _seed_events_and_attendees(db_session)

    first_time = datetime(2026, 12, 1, 10, 15, 0)
    second_time = datetime(2026, 12, 1, 10, 45, 0)

    # First check-in
    res1 = check_in_service.check_in_attendee(
        db_session,
        event_id=data["ev1"].id,
        organizer_id=data["org1"].id,
        token=TOKEN_VALID,
        now=first_time,
    )
    assert res1.result == "checked_in"
    assert res1.checked_in_at == first_time

    # Repeat check-in
    res2 = check_in_service.check_in_attendee(
        db_session,
        event_id=data["ev1"].id,
        organizer_id=data["org1"].id,
        token=TOKEN_VALID,
        now=second_time,
    )
    assert res2.result == "already_checked_in"
    assert res2.checked_in_at == first_time
    assert res2.attendee.checked_in_at == first_time


def test_check_in_permits_closed_event(db_session: Session) -> None:
    data = _seed_events_and_attendees(db_session)

    check_in_time = datetime(2026, 12, 3, 10, 5, 0)
    result = check_in_service.check_in_attendee(
        db_session,
        event_id=data["ev_closed"].id,
        organizer_id=data["org1"].id,
        token="44444444-4444-4444-8444-444444444444",
        now=check_in_time,
    )

    assert result.result == "checked_in"
    assert result.attendee.full_name == "Diana Prince"


def test_check_in_rejects_timezone_aware_now(db_session: Session) -> None:
    data = _seed_events_and_attendees(db_session)

    aware_now = datetime(2026, 12, 1, 10, 15, 0, tzinfo=timezone.utc)
    with pytest.raises(ValueError, match="naive"):
        check_in_service.check_in_attendee(
            db_session,
            event_id=data["ev1"].id,
            organizer_id=data["org1"].id,
            token=TOKEN_VALID,
            now=aware_now,
        )
