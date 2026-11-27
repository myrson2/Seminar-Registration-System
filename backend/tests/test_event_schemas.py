from datetime import datetime, timezone
import pytest
from pydantic import ValidationError

from app.schemas.event import (
    EventCreate,
    EventUpdate,
    EventOut,
    EventSummary,
    AttendeeOut,
    ResendOut,
)


def test_event_create_valid() -> None:
    data = {
        "title": "AI Research Seminar",
        "description": "Discussing deep learning advances",
        "location": "Room 101",
        "starts_at": "2026-12-05T09:00:00",
        "ends_at": "2026-12-05T12:00:00",
        "capacity": 100,
    }
    event = EventCreate(**data)
    assert event.title == "AI Research Seminar"
    assert event.capacity == 100
    assert event.starts_at == datetime(2026, 12, 5, 9, 0, 0)
    assert event.ends_at == datetime(2026, 12, 5, 12, 0, 0)
    assert event.starts_at.tzinfo is None


def test_event_create_rejects_negative_or_zero_capacity() -> None:
    base = {
        "title": "Seminar",
        "location": "Auditorium",
        "starts_at": "2026-12-05T09:00:00",
        "ends_at": "2026-12-05T12:00:00",
    }
    with pytest.raises(ValidationError):
        EventCreate(**base, capacity=0)
    with pytest.raises(ValidationError):
        EventCreate(**base, capacity=-10)


def test_event_create_rejects_invalid_time_order() -> None:
    base = {
        "title": "Seminar",
        "location": "Auditorium",
        "capacity": 50,
    }
    # starts_at == ends_at
    with pytest.raises(ValidationError):
        EventCreate(
            **base,
            starts_at="2026-12-05T09:00:00",
            ends_at="2026-12-05T09:00:00",
        )
    # starts_at > ends_at
    with pytest.raises(ValidationError):
        EventCreate(
            **base,
            starts_at="2026-12-05T13:00:00",
            ends_at="2026-12-05T12:00:00",
        )


def test_event_create_rejects_timezone_aware_datetime() -> None:
    base = {
        "title": "Seminar",
        "location": "Auditorium",
        "capacity": 50,
    }
    with pytest.raises(ValidationError):
        EventCreate(
            **base,
            starts_at="2026-12-05T09:00:00+00:00",
            ends_at="2026-12-05T12:00:00",
        )
    with pytest.raises(ValidationError):
        EventCreate(
            **base,
            starts_at="2026-12-05T09:00:00",
            ends_at="2026-12-05T12:00:00Z",
        )


def test_event_update_validation() -> None:
    # Partial updates allowed
    patch = EventUpdate(title="Updated Title")
    assert patch.title == "Updated Title"
    assert patch.capacity is None

    # Negative capacity rejected
    with pytest.raises(ValidationError):
        EventUpdate(capacity=0)

    # Timezone aware rejected
    with pytest.raises(ValidationError):
        EventUpdate(starts_at="2026-12-05T09:00:00Z")

    # If both provided, starts_at < ends_at checked
    with pytest.raises(ValidationError):
        EventUpdate(
            starts_at="2026-12-05T12:00:00",
            ends_at="2026-12-05T10:00:00",
        )


def test_event_out_and_summary_schemas() -> None:
    out = EventOut(
        id=1,
        slug="k7f2q9ab",
        title="Seminar",
        description=None,
        location="Room A",
        starts_at=datetime(2026, 12, 5, 9, 0, 0),
        ends_at=datetime(2026, 12, 5, 12, 0, 0),
        capacity=100,
        status="open",
        registered_count=15,
        created_at=datetime(2026, 11, 27, 9, 0, 0),
        updated_at=datetime(2026, 11, 27, 9, 0, 0),
    )
    assert out.slug == "k7f2q9ab"
    assert out.registered_count == 15

    summary = EventSummary(
        id=1,
        slug="k7f2q9ab",
        title="Seminar",
        starts_at=datetime(2026, 12, 5, 9, 0, 0),
        status="open",
        registered_count=15,
        capacity=100,
    )
    assert summary.capacity == 100


def test_attendee_and_resend_schemas() -> None:
    attendee = AttendeeOut(
        id=10,
        full_name="Jane Doe",
        email="jane@example.com",
        organization="Research Lab",
        contact_number="09123456789",
        qr_token="token-uuid-1234",
        email_status="sent",
        registered_at=datetime(2026, 11, 27, 9, 0, 0),
        checked_in_at=None,
    )
    assert attendee.contact_number == "09123456789"
    assert attendee.checked_in_at is None

    resend = ResendOut(registration_id=10, email_status="skipped")
    assert resend.registration_id == 10
    assert resend.email_status == "skipped"
