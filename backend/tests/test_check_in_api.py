from datetime import datetime
import pytest
from fastapi import FastAPI
from starlette.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.auth import get_current_organizer
from app.db.session import get_db
from app.models.event import Event
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.main import create_app

TOKEN_VALID = "3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b"
TOKEN_OTHER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"
TOKEN_UNKNOWN = "99999999-9999-4999-8999-999999999999"


@pytest.fixture
def api_test_data(db_session: Session) -> dict:
    org1 = Organizer(firebase_uid="uid_api_org1", email="org1@example.com")
    org2 = Organizer(firebase_uid="uid_api_org2", email="org2@example.com")
    db_session.add_all([org1, org2])
    db_session.commit()

    ev1 = Event(
        organizer_id=org1.id,
        slug="evslug01",
        title="CheckIn API Event",
        location="Hall 1",
        starts_at=datetime(2026, 12, 10, 10, 0, 0),
        ends_at=datetime(2026, 12, 10, 12, 0, 0),
        capacity=50,
        status="open",
    )
    ev2 = Event(
        organizer_id=org1.id,
        slug="evslug02",
        title="Other Event",
        location="Hall 2",
        starts_at=datetime(2026, 12, 11, 10, 0, 0),
        ends_at=datetime(2026, 12, 11, 12, 0, 0),
        capacity=30,
        status="open",
    )
    ev_foreign = Event(
        organizer_id=org2.id,
        slug="evforeign",
        title="Foreign Event",
        location="Hall 3",
        starts_at=datetime(2026, 12, 12, 10, 0, 0),
        ends_at=datetime(2026, 12, 12, 12, 0, 0),
        capacity=20,
        status="open",
    )
    db_session.add_all([ev1, ev2, ev_foreign])
    db_session.commit()

    reg1 = Registration(
        event_id=ev1.id,
        full_name="Sarah Connor",
        email="sarah@example.com",
        contact_number="09170000005",
        qr_token=TOKEN_VALID,
        email_status="sent",
    )
    reg2 = Registration(
        event_id=ev2.id,
        full_name="John Connor",
        email="john@example.com",
        contact_number="09170000006",
        qr_token=TOKEN_OTHER,
        email_status="sent",
    )
    db_session.add_all([reg1, reg2])
    db_session.commit()

    return {
        "org1": org1,
        "org2": org2,
        "ev1": ev1,
        "ev2": ev2,
        "ev_foreign": ev_foreign,
        "reg1": reg1,
        "reg2": reg2,
    }


@pytest.fixture
def auth_client(api_test_data: dict, db_session: Session) -> TestClient:
    app = create_app()
    app.dependency_overrides[get_current_organizer] = lambda: api_test_data["org1"]
    app.dependency_overrides[get_db] = lambda: db_session
    return TestClient(app)


def test_check_in_api_first_and_repeat_scan(auth_client: TestClient, api_test_data: dict) -> None:
    ev_id = api_test_data["ev1"].id

    # First scan -> 200 checked_in
    res1 = auth_client.post(
        f"/api/events/{ev_id}/check-in",
        json={"token": TOKEN_VALID},
    )
    assert res1.status_code == 200
    data1 = res1.json()
    assert data1["result"] == "checked_in"
    assert data1["attendee"]["full_name"] == "Sarah Connor"
    assert data1["attendee"]["email"] == "sarah@example.com"
    assert "checked_in_at" in data1
    assert "qr_token" not in data1
    assert "qr_token" not in data1["attendee"]
    first_time = data1["checked_in_at"]

    # Repeat scan -> 200 already_checked_in
    res2 = auth_client.post(
        f"/api/events/{ev_id}/check-in",
        json={"token": TOKEN_VALID},
    )
    assert res2.status_code == 200
    data2 = res2.json()
    assert data2["result"] == "already_checked_in"
    assert data2["checked_in_at"] == first_time
    assert data2["attendee"]["checked_in_at"] == first_time
    assert "qr_token" not in data2


def test_check_in_api_missing_auth(api_test_data: dict, db_session: Session) -> None:
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db_session
    client = TestClient(app)

    res = client.post(
        f"/api/events/{api_test_data['ev1'].id}/check-in",
        json={"token": TOKEN_VALID},
    )
    assert res.status_code == 401
    assert res.json()["code"] == "invalid_token"


@pytest.mark.critical
def test_check_in_api_non_owned_event_masks_404(auth_client: TestClient, api_test_data: dict) -> None:
    foreign_id = api_test_data["ev_foreign"].id

    res = auth_client.post(
        f"/api/events/{foreign_id}/check-in",
        json={"token": TOKEN_VALID},
    )
    assert res.status_code == 404
    assert res.json()["code"] == "event_not_found"


def test_check_in_api_unknown_token_returns_404(auth_client: TestClient, api_test_data: dict) -> None:
    ev_id = api_test_data["ev1"].id

    res = auth_client.post(
        f"/api/events/{ev_id}/check-in",
        json={"token": TOKEN_UNKNOWN},
    )
    assert res.status_code == 404
    assert res.json()["code"] == "not_found"
    assert res.json()["message"] == "QR token not found"


def test_check_in_api_wrong_event_returns_409(auth_client: TestClient, api_test_data: dict) -> None:
    ev_id = api_test_data["ev1"].id
    # TOKEN_OTHER belongs to ev2
    res = auth_client.post(
        f"/api/events/{ev_id}/check-in",
        json={"token": TOKEN_OTHER},
    )
    assert res.status_code == 409
    assert res.json()["code"] == "wrong_event"
    assert res.json()["message"] == "QR token belongs to another event"


def test_check_in_api_malformed_token_returns_422(auth_client: TestClient, api_test_data: dict) -> None:
    ev_id = api_test_data["ev1"].id

    res = auth_client.post(
        f"/api/events/{ev_id}/check-in",
        json={"token": "NOT-A-CANONICAL-UUID"},
    )
    assert res.status_code == 422
    assert res.json()["code"] == "validation_error"


def test_check_in_api_extra_field_returns_422(auth_client: TestClient, api_test_data: dict) -> None:
    ev_id = api_test_data["ev1"].id

    res = auth_client.post(
        f"/api/events/{ev_id}/check-in",
        json={"token": TOKEN_VALID, "extra": "field"},
    )
    assert res.status_code == 422
    assert res.json()["code"] == "validation_error"
