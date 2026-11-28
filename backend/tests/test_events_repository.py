from datetime import datetime
import pytest
from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.models.event import Event
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.repositories import events as event_repo
from app.schemas.event import EventCreate


@pytest.mark.critical
def test_get_owned_event_masks_cross_owner(db_session: Session) -> None:
    org_a = Organizer(firebase_uid="uid_a", email="a@example.com")
    org_b = Organizer(firebase_uid="uid_b", email="b@example.com")
    db_session.add_all([org_a, org_b])
    db_session.commit()

    event_b = Event(
        organizer_id=org_b.id,
        slug="slug-b",
        title="Event B",
        location="Room B",
        starts_at=datetime(2026, 12, 1, 10, 0),
        ends_at=datetime(2026, 12, 1, 12, 0),
        capacity=50,
        status="open",
    )
    db_session.add(event_b)
    db_session.commit()

    # Organizer A attempting to fetch Organizer B's event raises event_not_found (masked 404)
    with pytest.raises(DomainError) as exc_info:
        event_repo.get_owned_event(db_session, event_b.id, org_a.id)
    assert exc_info.value.code == "event_not_found"

    # Missing event also raises event_not_found
    with pytest.raises(DomainError) as exc_info:
        event_repo.get_owned_event(db_session, 99999, org_a.id)
    assert exc_info.value.code == "event_not_found"

    # Organizer B successfully fetches own event
    found = event_repo.get_owned_event(db_session, event_b.id, org_b.id)
    assert found.id == event_b.id


def test_list_events_with_count_owner_scoped(db_session: Session) -> None:
    org_a = Organizer(firebase_uid="uid_a2", email="a2@example.com")
    org_b = Organizer(firebase_uid="uid_b2", email="b2@example.com")
    db_session.add_all([org_a, org_b])
    db_session.commit()

    ev_a1 = Event(
        organizer_id=org_a.id,
        slug="slug-a1",
        title="Event A1",
        location="Room A1",
        starts_at=datetime(2026, 12, 5, 10, 0),
        ends_at=datetime(2026, 12, 5, 12, 0),
        capacity=100,
        status="open",
    )
    ev_a2 = Event(
        organizer_id=org_a.id,
        slug="slug-a2",
        title="Event A2",
        location="Room A2",
        starts_at=datetime(2026, 12, 2, 10, 0),
        ends_at=datetime(2026, 12, 2, 12, 0),
        capacity=50,
        status="closed",
    )
    ev_b = Event(
        organizer_id=org_b.id,
        slug="slug-b2",
        title="Event B2",
        location="Room B",
        starts_at=datetime(2026, 12, 3, 10, 0),
        ends_at=datetime(2026, 12, 3, 12, 0),
        capacity=30,
        status="open",
    )
    db_session.add_all([ev_a1, ev_a2, ev_b])
    db_session.commit()

    # Add a registration to ev_a1
    reg1 = Registration(
        event_id=ev_a1.id,
        full_name="Attendee 1",
        email="att1@example.com",
        contact_number="12345",
        qr_token="qr-1",
        email_status="sent",
    )
    db_session.add(reg1)
    db_session.commit()

    # List events for Organizer A: sorted by starts_at ASC (ev_a2 then ev_a1)
    results = event_repo.list_events_with_count(db_session, org_a.id)
    assert len(results) == 2
    assert results[0][0].id == ev_a2.id
    assert results[0][1] == 0
    assert results[1][0].id == ev_a1.id
    assert results[1][1] == 1

    # Organizer B's list contains only ev_b
    b_results = event_repo.list_events_with_count(db_session, org_b.id)
    assert len(b_results) == 1
    assert b_results[0][0].id == ev_b.id
