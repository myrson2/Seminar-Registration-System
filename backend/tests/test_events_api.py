from datetime import datetime
import pytest
from fastapi import FastAPI
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.core.auth import get_current_organizer
from app.core.config import Settings
from app.db.session import get_db
from app.main import create_app
from app.models.organizer import Organizer


@pytest.fixture
def test_app_and_orgs(settings: Settings, db_session: Session) -> tuple[FastAPI, Organizer, Organizer]:
    org_a = Organizer(firebase_uid="uid_api_a", email="organizer-a@example.com")
    org_b = Organizer(firebase_uid="uid_api_b", email="organizer-b@example.com")
    db_session.add_all([org_a, org_b])
    db_session.commit()
    db_session.refresh(org_a)
    db_session.refresh(org_b)

    app = create_app(settings)
    app.dependency_overrides[get_db] = lambda: db_session
    return app, org_a, org_b


def test_create_and_get_event_api(test_app_and_orgs: tuple[FastAPI, Organizer, Organizer]) -> None:
    app, org_a, _ = test_app_and_orgs
    app.dependency_overrides[get_current_organizer] = lambda: org_a
    client = TestClient(app)

    payload = {
        "title": "Research Seminar",
        "description": "Annual research seminar",
        "location": "Room 101",
        "starts_at": "2026-12-05T09:00:00",
        "ends_at": "2026-12-05T12:00:00",
        "capacity": 100,
    }

    resp = client.post("/api/events", json=payload)
    assert resp.status_code == 201
    created = resp.json()
    assert created["title"] == "Research Seminar"
    assert created["capacity"] == 100
    assert len(created["slug"]) == 8
    assert created["registered_count"] == 0
    event_id = created["id"]

    # GET /api/events/{id}
    get_resp = client.get(f"/api/events/{event_id}")
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == event_id

    # GET /api/events
    list_resp = client.get("/api/events")
    assert list_resp.status_code == 200
    events = list_resp.json()
    assert len(events) == 1
    assert events[0]["id"] == event_id


def test_cross_owner_get_event_returns_masked_404(
    test_app_and_orgs: tuple[FastAPI, Organizer, Organizer]
) -> None:
    app, org_a, org_b = test_app_and_orgs

    # Create event as org_a
    app.dependency_overrides[get_current_organizer] = lambda: org_a
    client_a = TestClient(app)
    payload = {
        "title": "Private Event A",
        "location": "Room A",
        "starts_at": "2026-12-05T09:00:00",
        "ends_at": "2026-12-05T12:00:00",
        "capacity": 50,
    }
    resp = client_a.post("/api/events", json=payload)
    event_id = resp.json()["id"]

    # Now request as org_b
    app.dependency_overrides[get_current_organizer] = lambda: org_b
    client_b = TestClient(app)
    get_resp = client_b.get(f"/api/events/{event_id}")
    assert get_resp.status_code == 404
    assert get_resp.json()["code"] == "event_not_found"

    # List as org_b returns empty
    list_resp = client_b.get("/api/events")
    assert list_resp.status_code == 200
    assert list_resp.json() == []


def test_patch_event_and_capacity_rule(
    test_app_and_orgs: tuple[FastAPI, Organizer, Organizer], db_session: Session
) -> None:
    from app.models.registration import Registration

    app, org_a, org_b = test_app_and_orgs
    app.dependency_overrides[get_current_organizer] = lambda: org_a
    client = TestClient(app)

    create_resp = client.post(
        "/api/events",
        json={
            "title": "Patch Event",
            "location": "Room 10",
            "starts_at": "2026-12-05T09:00:00",
            "ends_at": "2026-12-05T12:00:00",
            "capacity": 50,
        },
    )
    event_id = create_resp.json()["id"]

    # Seed 2 registrations
    r1 = Registration(
        event_id=event_id,
        full_name="Reg 1",
        email="r1@example.com",
        contact_number="123",
        qr_token="qr-r1",
    )
    r2 = Registration(
        event_id=event_id,
        full_name="Reg 2",
        email="r2@example.com",
        contact_number="124",
        qr_token="qr-r2",
    )
    db_session.add_all([r1, r2])
    db_session.commit()

    # Valid patch: change title and capacity to 2
    patch_resp = client.patch(
        f"/api/events/{event_id}",
        json={"title": "Updated Title", "capacity": 2},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["title"] == "Updated Title"
    assert patch_resp.json()["capacity"] == 2
    assert patch_resp.json()["registered_count"] == 2

    # Lowering capacity below registration count -> 409
    patch_low = client.patch(f"/api/events/{event_id}", json={"capacity": 1})
    assert patch_low.status_code == 409
    assert patch_low.json()["code"] == "capacity_below_registration_count"

    # Single-field patch of ends_at < starts_at -> 422
    patch_time = client.patch(
        f"/api/events/{event_id}",
        json={"ends_at": "2026-12-05T08:00:00"},
    )
    assert patch_time.status_code == 422
    assert patch_time.json()["code"] == "validation_error"

    # Cross-owner patch returns masked 404
    app.dependency_overrides[get_current_organizer] = lambda: org_b
    client_b = TestClient(app)
    cross_patch = client_b.patch(
        f"/api/events/{event_id}",
        json={"title": "Hacked"},
    )
    assert cross_patch.status_code == 404
    assert cross_patch.json()["code"] == "event_not_found"


def test_open_and_close_event_idempotent(
    test_app_and_orgs: tuple[FastAPI, Organizer, Organizer]
) -> None:
    app, org_a, org_b = test_app_and_orgs
    app.dependency_overrides[get_current_organizer] = lambda: org_a
    client = TestClient(app)

    create_resp = client.post(
        "/api/events",
        json={
            "title": "Status Event",
            "location": "Room 5",
            "starts_at": "2026-12-05T09:00:00",
            "ends_at": "2026-12-05T12:00:00",
            "capacity": 30,
        },
    )
    event_id = create_resp.json()["id"]
    assert create_resp.json()["status"] == "open"

    # Close event
    close_resp = client.post(f"/api/events/{event_id}/close")
    assert close_resp.status_code == 200
    assert close_resp.json()["status"] == "closed"

    # Close again (idempotent)
    close_resp2 = client.post(f"/api/events/{event_id}/close")
    assert close_resp2.status_code == 200
    assert close_resp2.json()["status"] == "closed"

    # Open event
    open_resp = client.post(f"/api/events/{event_id}/open")
    assert open_resp.status_code == 200
    assert open_resp.json()["status"] == "open"

    # Open again (idempotent)
    open_resp2 = client.post(f"/api/events/{event_id}/open")
    assert open_resp2.status_code == 200
    assert open_resp2.json()["status"] == "open"

    # Cross-owner open/close returns masked 404
    app.dependency_overrides[get_current_organizer] = lambda: org_b
    client_b = TestClient(app)
    assert client_b.post(f"/api/events/{event_id}/open").status_code == 404
    assert client_b.post(f"/api/events/{event_id}/close").status_code == 404


def test_attendees_list_and_resend_ticket(
    test_app_and_orgs: tuple[FastAPI, Organizer, Organizer], db_session: Session
) -> None:
    from app.models.registration import Registration

    app, org_a, org_b = test_app_and_orgs
    app.dependency_overrides[get_current_organizer] = lambda: org_a
    client = TestClient(app)

    create_resp = client.post(
        "/api/events",
        json={
            "title": "Attendees Event",
            "location": "Room 9",
            "starts_at": "2026-12-05T09:00:00",
            "ends_at": "2026-12-05T12:00:00",
            "capacity": 50,
        },
    )
    event_id = create_resp.json()["id"]

    # Seed 2 registrations
    r1 = Registration(
        event_id=event_id,
        full_name="Jane Doe",
        email="jane@example.com",
        organization="Example Corp",
        contact_number="123456789",
        qr_token="550e8400-e29b-41d4-a716-446655440001",
        email_status="pending",
    )
    r2 = Registration(
        event_id=event_id,
        full_name="John Smith",
        email="john@example.com",
        contact_number="987654321",
        qr_token="550e8400-e29b-41d4-a716-446655440002",
        email_status="sent",
    )
    db_session.add_all([r1, r2])
    db_session.commit()

    # GET /api/events/{id}/registrations
    att_resp = client.get(f"/api/events/{event_id}/registrations")
    assert att_resp.status_code == 200
    attendees = att_resp.json()
    assert len(attendees) == 2
    assert attendees[0]["full_name"] == "Jane Doe"
    assert attendees[0]["email_status"] == "pending"

    # POST /api/events/{id}/registrations/{rid}/resend (no key configured -> skipped)
    resend_resp = client.post(f"/api/events/{event_id}/registrations/{r1.id}/resend")
    assert resend_resp.status_code == 200
    assert resend_resp.json() == {
        "registration_id": r1.id,
        "email_status": "skipped",
    }

    # Verify status persisted in database
    db_session.refresh(r1)
    assert r1.email_status == "skipped"

    # Cross-owner access returns masked 404
    app.dependency_overrides[get_current_organizer] = lambda: org_b
    client_b = TestClient(app)
    assert client_b.get(f"/api/events/{event_id}/registrations").status_code == 404
    assert (
        client_b.post(f"/api/events/{event_id}/registrations/{r1.id}/resend").status_code
        == 404
    )

    # Missing registration id on owned event returns 404 registration_not_found
    app.dependency_overrides[get_current_organizer] = lambda: org_a
    missing_resend = client.post(f"/api/events/{event_id}/registrations/99999/resend")
    assert missing_resend.status_code == 404
    assert missing_resend.json()["code"] == "registration_not_found"
