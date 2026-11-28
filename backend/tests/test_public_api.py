import ast
import logging
import uuid
from datetime import datetime
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.routing import APIRoute
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.core.auth import get_current_organizer
from app.core.config import Settings
from app.core.errors import DomainError
from app.db.session import get_db
from app.main import create_app
from app.models.event import Event
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.repositories import public as public_repo
from app.services import registration as registration_service

UUID_FIXTURE = "550e8400-e29b-41d4-a716-446655440000"


@pytest.fixture
def public_client(settings: Settings, db_session: Session) -> TestClient:
    app: FastAPI = create_app(settings, session_factory=lambda: db_session)
    app.dependency_overrides[get_db] = lambda: db_session
    return TestClient(app)


def _seed_public_event(
    db_session: Session,
    *,
    slug: str = "k7f2q9ab",
    title: str = "Public Seminar",
    status: str = "open",
    capacity: int = 100,
    uid_suffix: str = "1",
) -> Event:
    org = Organizer(
        firebase_uid=f"uid_pub_api_{uid_suffix}",
        email=f"pub-api-{uid_suffix}@example.com",
    )
    db_session.add(org)
    db_session.commit()

    ev = Event(
        organizer_id=org.id,
        slug=slug,
        title=title,
        description="Open to all attendees",
        location="Main Hall",
        starts_at=datetime(2026, 12, 12, 9, 0, 0),
        ends_at=datetime(2026, 12, 12, 11, 30, 0),
        capacity=capacity,
        status=status,
    )
    db_session.add(ev)
    db_session.commit()
    db_session.refresh(ev)
    return ev


def test_get_public_event_succeeds_without_auth_and_returns_exact_keys(
    public_client: TestClient, db_session: Session
) -> None:
    ev = _seed_public_event(db_session, slug="k7f2q9ab", status="open", uid_suffix="ok")
    db_session.add_all(
        [
            Registration(
                event_id=ev.id,
                full_name="Alice",
                email="alice@example.com",
                organization="Uni",
                contact_number="09171111111",
                qr_token="secret-qr-alice",
                email_status="sent",
            ),
            Registration(
                event_id=ev.id,
                full_name="Bob",
                email="bob@example.com",
                contact_number="09172222222",
                qr_token="secret-qr-bob",
                email_status="pending",
            ),
        ]
    )
    db_session.commit()

    # Request with NO Authorization header
    resp = public_client.get("/api/public/events/k7f2q9ab")
    assert resp.status_code == 200

    body = resp.json()
    expected_keys = {
        "slug",
        "title",
        "description",
        "location",
        "starts_at",
        "ends_at",
        "capacity",
        "status",
        "registered_count",
    }
    assert set(body.keys()) == expected_keys
    assert body == {
        "slug": "k7f2q9ab",
        "title": "Public Seminar",
        "description": "Open to all attendees",
        "location": "Main Hall",
        "starts_at": "2026-12-12T09:00:00",
        "ends_at": "2026-12-12T11:30:00",
        "capacity": 100,
        "status": "open",
        "registered_count": 2,
    }
    assert "secret-qr-alice" not in resp.text
    assert "secret-qr-bob" not in resp.text

    # Closed event is still viewable on public event lookup with status == "closed"
    _seed_public_event(db_session, slug="closed99", status="closed", uid_suffix="closed")
    closed_resp = public_client.get("/api/public/events/closed99")
    assert closed_resp.status_code == 200
    assert closed_resp.json()["status"] == "closed"
    assert closed_resp.json()["registered_count"] == 0


def test_get_public_event_missing_and_case_mismatched_slug_return_404(
    public_client: TestClient, db_session: Session
) -> None:
    _seed_public_event(db_session, slug="k7f2q9ab", uid_suffix="404")

    missing_resp = public_client.get("/api/public/events/unknown9")
    assert missing_resp.status_code == 404
    assert missing_resp.json() == {
        "code": "event_not_found",
        "message": "Event not found",
    }

    case_resp = public_client.get("/api/public/events/K7f2q9ab")
    assert case_resp.status_code == 404
    assert case_resp.json() == {
        "code": "event_not_found",
        "message": "Event not found",
    }


def test_get_public_event_trims_whitespace_and_rejects_blank_slug(
    public_client: TestClient, db_session: Session
) -> None:
    _seed_public_event(db_session, slug="k7f2q9ab", uid_suffix="trim")

    trimmed_resp = public_client.get("/api/public/events/%20k7f2q9ab%20")
    assert trimmed_resp.status_code == 200
    assert trimmed_resp.json()["slug"] == "k7f2q9ab"

    blank_resp = public_client.get("/api/public/events/%20%20%20")
    assert blank_resp.status_code == 422
    assert blank_resp.json()["code"] == "validation_error"
    assert blank_resp.json()["message"] == "Request validation failed"


def test_service_get_public_event_raises_domain_error_when_missing(
    db_session: Session,
) -> None:
    with pytest.raises(DomainError) as exc_info:
        registration_service.get_public_event(db_session, "unknown9")
    assert exc_info.value.code == "event_not_found"
    assert exc_info.value.message == "Event not found"


def test_layering_and_no_auth_dependency_on_public_routes(settings: Settings) -> None:
    app_dir = Path(__file__).resolve().parents[1] / "app"
    service_path = app_dir / "services" / "registration.py"
    router_path = app_dir / "api" / "public.py"

    forbidden_sql_names = {"select", "func", "insert", "update", "delete", "text"}
    allowed_sqlalchemy_imports: dict[Path, set[tuple[str, str]]] = {
        service_path: {
            ("sqlalchemy.exc", "IntegrityError"),
            ("sqlalchemy.orm", "Session"),
        },
        router_path: {
            ("sqlalchemy.orm", "Session"),
        },
    }

    for file_path in (service_path, router_path):
        tree = ast.parse(file_path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    assert alias.name != "sqlalchemy" and not alias.name.startswith(
                        "sqlalchemy."
                    ), f"{file_path.name} must not use bare sqlalchemy imports ({alias.name})"
                    assert not alias.name.startswith("app.models"), (
                        f"{file_path.name} must not import ORM models directly"
                    )
            elif isinstance(node, ast.ImportFrom):
                module = node.module or ""
                imported = {alias.name for alias in node.names}
                if module == "sqlalchemy" or module.startswith("sqlalchemy."):
                    assert imported.isdisjoint(forbidden_sql_names), (
                        f"{file_path.name} must not import SQL builders {imported & forbidden_sql_names}"
                    )
                    pairs = {(module, name) for name in imported}
                    disallowed = pairs - allowed_sqlalchemy_imports[file_path]
                    assert not disallowed, (
                        f"{file_path.name} imported disallowed sqlalchemy symbols: {disallowed}"
                    )
                assert not module.startswith("app.models"), (
                    f"{file_path.name} must not import ORM models directly"
                )
                if module == "app":
                    assert "models" not in imported, (
                        f"{file_path.name} must not import app.models"
                    )

    # Router additionally must not import repositories or organizer auth
    router_tree = ast.parse(router_path.read_text(encoding="utf-8"))
    for node in ast.walk(router_tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                assert not alias.name.startswith("app.repositories")
                assert not alias.name.startswith("app.core.auth")
        elif isinstance(node, ast.ImportFrom):
            module = node.module or ""
            imported = {alias.name for alias in node.names}
            assert not module.startswith("app.repositories")
            assert "repositories" not in imported
            assert not module.startswith("app.core.auth")
            assert "get_current_organizer" not in imported

    # Inspect public router dependencies and mounted OpenAPI paths
    from app.api import public as public_api

    get_routes = [
        route
        for route in public_api.router.routes
        if isinstance(route, APIRoute)
        and route.path == "/public/events/{slug}"
        and "GET" in route.methods
    ]
    assert len(get_routes) == 1
    get_deps = {dep.call for dep in get_routes[0].dependant.dependencies}
    assert get_deps == {get_db}
    assert get_current_organizer not in get_deps

    post_routes = [
        route
        for route in public_api.router.routes
        if isinstance(route, APIRoute)
        and route.path == "/public/events/{slug}/registrations"
        and "POST" in route.methods
    ]
    assert len(post_routes) == 1
    assert post_routes[0].status_code == 201
    post_deps = {dep.call for dep in post_routes[0].dependant.dependencies}
    assert post_deps == {get_db}
    assert get_current_organizer not in post_deps

    app = create_app(settings)
    openapi_paths = app.openapi()["paths"]
    assert "/api/public/events/{slug}" in openapi_paths
    assert "security" not in openapi_paths["/api/public/events/{slug}"]["get"]
    assert "/api/public/events/{slug}/registrations" in openapi_paths
    assert "security" not in openapi_paths["/api/public/events/{slug}/registrations"]["post"]


def test_post_public_registration_returns_201_without_qr_token_and_persists_uuid(
    public_client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _seed_public_event(
        db_session,
        slug="k7f2q9ab",
        title="Research Seminar",
        status="open",
        capacity=50,
        uid_suffix="post201",
    )
    monkeypatch.setattr(uuid, "uuid4", lambda: uuid.UUID(UUID_FIXTURE))

    resp = public_client.post(
        "/api/public/events/%20k7f2q9ab%20/registrations",
        json={
            "full_name": "  Jane Doe  ",
            "email": "  JANE@Example.com ",
            "organization": "  Research Lab  ",
            "contact_number": " 09171234567 ",
        },
    )
    assert resp.status_code == 201

    body = resp.json()
    assert set(body.keys()) == {
        "id",
        "full_name",
        "email",
        "event_title",
        "registered_at",
        "email_status",
    }
    assert isinstance(body["id"], int)
    assert body["full_name"] == "Jane Doe"
    assert body["email"] == "jane@example.com"
    assert body["event_title"] == "Research Seminar"
    assert isinstance(body["registered_at"], str) and len(body["registered_at"]) > 0
    assert body["email_status"] == "pending"
    assert "qr_token" not in body
    assert UUID_FIXTURE not in resp.text

    stored = db_session.get(Registration, body["id"])
    assert stored is not None
    assert stored.qr_token == UUID_FIXTURE
    assert stored.email_status == "skipped"


def test_post_public_registration_check_order_and_no_qr_leak_on_duplicate(
    public_client: TestClient,
    db_session: Session,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # 1. Closed + full event: duplicate email STILL returns 409 already_registered;
    #    non-duplicate email returns 409 event_closed (before event_full).
    closed_full = _seed_public_event(
        db_session,
        slug="closedf1",
        title="Closed Seminar",
        status="closed",
        capacity=1,
        uid_suffix="postcf",
    )
    db_session.add(
        Registration(
            event_id=closed_full.id,
            full_name="Jane Doe",
            email="jane@example.com",
            contact_number="09170000001",
            qr_token="secret-qr-closed-999",
            email_status="sent",
        )
    )
    db_session.commit()

    caplog.set_level(logging.DEBUG)
    dup_closed_resp = public_client.post(
        "/api/public/events/closedf1/registrations",
        json={
            "full_name": "Jane Doe",
            "email": "JANE@EXAMPLE.COM",
            "contact_number": "09179999999",
        },
    )
    assert dup_closed_resp.status_code == 409
    assert dup_closed_resp.json() == {
        "code": "already_registered",
        "message": "Email is already registered for this event",
    }
    assert "qr_token" not in dup_closed_resp.json()
    assert "secret-qr-closed-999" not in dup_closed_resp.text
    assert "secret-qr-closed-999" not in caplog.text

    new_on_closed_resp = public_client.post(
        "/api/public/events/closedf1/registrations",
        json={
            "full_name": "Bob New",
            "email": "bob@example.com",
            "contact_number": "09178888888",
        },
    )
    assert new_on_closed_resp.status_code == 409
    assert new_on_closed_resp.json() == {
        "code": "event_closed",
        "message": "Event is closed",
    }

    # 2. Open event with capacity=1: first succeeds (201), duplicate returns already_registered,
    #    second distinct attendee returns 409 event_full.
    open_cap1 = _seed_public_event(
        db_session,
        slug="opencap1",
        title="Limited Seminar",
        status="open",
        capacity=1,
        uid_suffix="postoc",
    )
    open_cap1_id = open_cap1.id
    first_resp = public_client.post(
        "/api/public/events/opencap1/registrations",
        json={
            "full_name": "Alice First",
            "email": "alice@example.com",
            "contact_number": "09171111111",
        },
    )
    assert first_resp.status_code == 201
    stored_alice = db_session.get(Registration, first_resp.json()["id"])
    assert stored_alice is not None
    alice_qr = stored_alice.qr_token

    caplog.clear()
    dup_open_full_resp = public_client.post(
        "/api/public/events/opencap1/registrations",
        json={
            "full_name": "Alice Again",
            "email": "  ALICE@example.com ",
            "contact_number": "09171111112",
        },
    )
    assert dup_open_full_resp.status_code == 409
    assert dup_open_full_resp.json() == {
        "code": "already_registered",
        "message": "Email is already registered for this event",
    }
    assert alice_qr not in dup_open_full_resp.text
    assert alice_qr not in caplog.text

    second_resp = public_client.post(
        "/api/public/events/opencap1/registrations",
        json={
            "full_name": "Bob Second",
            "email": "bob@example.com",
            "contact_number": "09172222222",
        },
    )
    assert second_resp.status_code == 409
    assert second_resp.json() == {
        "code": "event_full",
        "message": "Event has reached maximum capacity",
    }
    assert public_repo.get_registration_count(db_session, open_cap1_id) == 1


def test_post_public_registration_missing_and_mixed_case_slug_return_404(
    public_client: TestClient, db_session: Session
) -> None:
    _seed_public_event(db_session, slug="k7f2q9ab", uid_suffix="post404")
    valid_body = {
        "full_name": "Jane Doe",
        "email": "jane@example.com",
        "contact_number": "09171234567",
    }

    missing_resp = public_client.post(
        "/api/public/events/unknown9/registrations", json=valid_body
    )
    assert missing_resp.status_code == 404
    assert missing_resp.json() == {
        "code": "event_not_found",
        "message": "Event not found",
    }

    case_resp = public_client.post(
        "/api/public/events/K7f2q9ab/registrations", json=valid_body
    )
    assert case_resp.status_code == 404
    assert case_resp.json() == {
        "code": "event_not_found",
        "message": "Event not found",
    }


def test_post_public_registration_validation_errors_return_422(
    public_client: TestClient, db_session: Session
) -> None:
    ev = _seed_public_event(db_session, slug="k7f2q9ab", uid_suffix="post422")

    blank_name_resp = public_client.post(
        "/api/public/events/k7f2q9ab/registrations",
        json={
            "full_name": "   ",
            "email": "jane@example.com",
            "contact_number": "09171234567",
        },
    )
    assert blank_name_resp.status_code == 422
    assert blank_name_resp.json()["code"] == "validation_error"
    assert blank_name_resp.json()["message"] == "Request validation failed"

    bad_email_resp = public_client.post(
        "/api/public/events/k7f2q9ab/registrations",
        json={
            "full_name": "Jane Doe",
            "email": "invalid-email",
            "contact_number": "09171234567",
        },
    )
    assert bad_email_resp.status_code == 422
    assert bad_email_resp.json()["code"] == "validation_error"
    assert bad_email_resp.json()["message"] == "Request validation failed"

    for extra_key, extra_val in (("organizer_id", 1), ("qr_token", "injected-token")):
        extra_resp = public_client.post(
            "/api/public/events/k7f2q9ab/registrations",
            json={
                "full_name": "Jane Doe",
                "email": "jane@example.com",
                "contact_number": "09171234567",
                extra_key: extra_val,
            },
        )
        assert extra_resp.status_code == 422
        assert extra_resp.json()["code"] == "validation_error"
        assert extra_resp.json()["message"] == "Request validation failed"

    blank_slug_resp = public_client.post(
        "/api/public/events/%20%20/registrations",
        json={
            "full_name": "Jane Doe",
            "email": "jane@example.com",
            "contact_number": "09171234567",
        },
    )
    assert blank_slug_resp.status_code == 422
    assert blank_slug_resp.json()["code"] == "validation_error"

    assert public_repo.get_registration_count(db_session, ev.id) == 0


def test_post_public_registration_qr_collision_returns_500_without_leaking_token(
    public_client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    ev = _seed_public_event(db_session, slug="qrcolapi", uid_suffix="post500")
    db_session.add(
        Registration(
            event_id=ev.id,
            full_name="Alice",
            email="alice@example.com",
            contact_number="09170000001",
            qr_token=UUID_FIXTURE,
            email_status="pending",
        )
    )
    db_session.commit()

    monkeypatch.setattr(uuid, "uuid4", lambda: uuid.UUID(UUID_FIXTURE))
    caplog.set_level(logging.DEBUG)

    resp = public_client.post(
        "/api/public/events/qrcolapi/registrations",
        json={
            "full_name": "Bob",
            "email": "bob@example.com",
            "contact_number": "09170000002",
        },
    )
    assert resp.status_code == 500
    assert resp.json() == {
        "code": "internal_error",
        "message": "Internal server error",
    }
    assert UUID_FIXTURE not in resp.text
    assert UUID_FIXTURE not in caplog.text
    assert public_repo.get_registration_count(db_session, ev.id) == 1


