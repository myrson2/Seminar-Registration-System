from collections.abc import Generator
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.errors import DomainError
from app.db.session import get_db
from app.main import create_app
from app.models.organizer import Organizer


@pytest.fixture
def auth_settings() -> Settings:
    return Settings(
        _env_file=None,
        database_url="sqlite:///:memory:",
        cors_origins="http://a.test",
        organizer_allowlist="organizer@example.com, allowed2@example.com",
    )


@pytest.fixture
def auth_client(auth_settings: Settings, db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app(auth_settings)
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_settings] = lambda: auth_settings
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


def test_missing_authorization_header(auth_client: TestClient) -> None:
    response = auth_client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.json() == {
        "code": "invalid_token",
        "message": "Invalid or missing authentication token",
    }


def test_malformed_authorization_header(auth_client: TestClient) -> None:
    response_basic = auth_client.get(
        "/api/auth/me", headers={"Authorization": "Basic not_bearer"}
    )
    assert response_basic.status_code == 401
    assert response_basic.json()["code"] == "invalid_token"

    response_empty_bearer = auth_client.get(
        "/api/auth/me", headers={"Authorization": "Bearer "}
    )
    assert response_empty_bearer.status_code == 401
    assert response_empty_bearer.json()["code"] == "invalid_token"


def test_token_verification_failure(
    auth_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fake_verify_fail(token: str) -> dict:
        raise ValueError("Invalid token signature")

    monkeypatch.setattr("app.core.auth.verify_firebase_token", fake_verify_fail)

    response = auth_client.get(
        "/api/auth/me", headers={"Authorization": "Bearer bad_signature_token"}
    )
    assert response.status_code == 401
    assert response.json() == {
        "code": "invalid_token",
        "message": "Invalid or missing authentication token",
    }


def test_unverified_email_token(
    auth_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    unverified_claims = {
        "uid": "google_uid_unverified",
        "email": "organizer@example.com",
        "email_verified": False,
    }
    monkeypatch.setattr(
        "app.core.auth.verify_firebase_token", lambda token: unverified_claims
    )

    response = auth_client.get(
        "/api/auth/me", headers={"Authorization": "Bearer unverified_token"}
    )
    assert response.status_code == 401
    assert response.json() == {
        "code": "invalid_token",
        "message": "Invalid or missing authentication token",
    }


def test_disallowed_organizer_email(
    auth_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    disallowed_claims = {
        "uid": "google_uid_outsider",
        "email": "outsider@example.com",
        "email_verified": True,
    }
    monkeypatch.setattr(
        "app.core.auth.verify_firebase_token", lambda token: disallowed_claims
    )

    response = auth_client.get(
        "/api/auth/me", headers={"Authorization": "Bearer outsider_token"}
    )
    assert response.status_code == 403
    assert response.json() == {
        "code": "organizer_not_allowed",
        "message": "Organizer email is not in the allowlist",
    }


def test_valid_token_upserts_and_returns_organizer(
    auth_client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    valid_claims = {
        "uid": "google_uid_12345",
        "email": " Organizer@Example.com ",
        "email_verified": True,
    }
    monkeypatch.setattr(
        "app.core.auth.verify_firebase_token", lambda token: valid_claims
    )

    response = auth_client.get(
        "/api/auth/me", headers={"Authorization": "Bearer valid_jwt_token"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "organizer@example.com"
    assert isinstance(data["id"], int)

    # Verify database state
    row = db_session.scalar(
        select(Organizer).where(Organizer.firebase_uid == "google_uid_12345")
    )
    assert row is not None
    assert row.id == data["id"]
    assert row.email == "organizer@example.com"


def test_idempotent_upsert_on_repeated_calls(
    auth_client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    claims_1 = {
        "uid": "google_uid_repeat",
        "email": "organizer@example.com",
        "email_verified": True,
    }
    monkeypatch.setattr("app.core.auth.verify_firebase_token", lambda token: claims_1)

    r1 = auth_client.get(
        "/api/auth/me", headers={"Authorization": "Bearer token_1"}
    )
    assert r1.status_code == 200
    org_id = r1.json()["id"]

    # Call again with updated email under same uid
    claims_2 = {
        "uid": "google_uid_repeat",
        "email": "allowed2@example.com",
        "email_verified": True,
    }
    monkeypatch.setattr("app.core.auth.verify_firebase_token", lambda token: claims_2)

    r2 = auth_client.get(
        "/api/auth/me", headers={"Authorization": "Bearer token_2"}
    )
    assert r2.status_code == 200
    assert r2.json()["id"] == org_id
    assert r2.json()["email"] == "allowed2@example.com"

    # Total rows in organizers for this uid must remain exactly 1
    rows = db_session.scalars(
        select(Organizer).where(Organizer.firebase_uid == "google_uid_repeat")
    ).all()
    assert len(rows) == 1
    assert rows[0].email == "allowed2@example.com"


def test_unconfigured_firebase_returns_500(
    auth_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fake_verify_unconfigured(token: str) -> dict:
        raise DomainError("firebase_not_configured", "Firebase Admin credentials are not configured")

    monkeypatch.setattr(
        "app.core.auth.verify_firebase_token", fake_verify_unconfigured
    )

    response = auth_client.get(
        "/api/auth/me", headers={"Authorization": "Bearer any_token"}
    )
    assert response.status_code == 500
    assert response.json() == {
        "code": "internal_error",
        "message": "Internal server error",
    }
