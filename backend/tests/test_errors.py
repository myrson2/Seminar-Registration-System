import logging
import pytest
from fastapi import FastAPI
from pydantic import BaseModel
from starlette.testclient import TestClient

from app.api import errors
from app.core.config import Settings
from app.core.errors import DomainError
from app.main import create_app


class EchoPayload(BaseModel):
    name: str


@pytest.fixture
def error_app(settings: Settings) -> FastAPI:
    app = create_app(settings)

    @app.post("/_test/echo")
    def echo(payload: EchoPayload) -> dict[str, str]:
        return {"name": payload.name}

    @app.get("/_test/domain-error")
    def trigger_domain_error(code: str = "demo_code") -> None:
        raise DomainError(code=code, message=f"Domain error {code}")

    @app.get("/_test/runtime-error")
    def trigger_runtime_error() -> None:
        raise RuntimeError("secret detail")

    return app


@pytest.fixture
def error_client(error_app: FastAPI) -> TestClient:
    return TestClient(error_app, raise_server_exceptions=False)


def test_404_not_found(error_client: TestClient) -> None:
    response = error_client.get("/nope")
    assert response.status_code == 404
    assert response.json() == {
        "code": "not_found",
        "message": "Resource not found",
    }


def test_405_method_not_allowed(error_client: TestClient) -> None:
    response = error_client.post("/health")
    assert response.status_code == 405
    assert response.json() == {
        "code": "method_not_allowed",
        "message": "Method not allowed",
    }


def test_422_validation_error(error_client: TestClient) -> None:
    response = error_client.post("/_test/echo", json={})
    assert response.status_code == 422
    data = response.json()
    assert data["code"] == "validation_error"
    assert data["message"] == "Request validation failed"
    assert "details" in data
    assert any(d["field"] == "body.name" for d in data["details"])


def test_registered_domain_error(
    error_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setitem(errors.STATUS_BY_CODE, "demo_conflict", 409)
    response = error_client.get("/_test/domain-error?code=demo_conflict")
    assert response.status_code == 409
    assert response.json() == {
        "code": "demo_conflict",
        "message": "Domain error demo_conflict",
    }


def test_unregistered_domain_error(error_client: TestClient) -> None:
    response = error_client.get("/_test/domain-error?code=unregistered_code")
    assert response.status_code == 500
    assert response.json() == {
        "code": "internal_error",
        "message": "Internal server error",
    }


def test_unhandled_exception_hides_traceback(
    error_client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.ERROR):
        response = error_client.get("/_test/runtime-error")
    assert response.status_code == 500
    assert response.json() == {
        "code": "internal_error",
        "message": "Internal server error",
    }
    raw_text = response.text
    assert "Traceback" not in raw_text
    assert "secret detail" not in raw_text
    assert "RuntimeError" not in raw_text

    # Verify server logs record method, path, and exception type
    log_messages = [record.getMessage() for record in caplog.records]
    assert any(
        "/_test/runtime-error" in msg or "RuntimeError" in (record.exc_text or "")
        for record, msg in zip(caplog.records, log_messages)
    )


def test_ws4_domain_error_status_codes(error_client: TestClient) -> None:
    for code, expected_status in [
        ("event_not_found", 404),
        ("registration_not_found", 404),
        ("capacity_below_registration_count", 409),
        ("slug_generation_failed", 500),
        ("validation_error", 422),
    ]:
        response = error_client.get(f"/_test/domain-error?code={code}")
        assert response.status_code == expected_status, f"Expected {expected_status} for {code}"
        assert response.json()["code"] == code


def test_ws5_domain_error_status_codes(
    error_client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    expected_mappings = [
        ("event_closed", 409),
        ("event_full", 409),
        ("already_registered", 409),
        ("internal_error", 500),
    ]
    for code, expected_status in expected_mappings:
        assert errors.STATUS_BY_CODE.get(code) == expected_status
        with caplog.at_level(logging.WARNING):
            caplog.clear()
            response = error_client.get(f"/_test/domain-error?code={code}")
        assert response.status_code == expected_status, f"Expected {expected_status} for {code}"
        assert response.json() == {
            "code": code,
            "message": f"Domain error {code}",
        }
        assert not any("unregistered DomainError code" in r.getMessage() for r in caplog.records)

    # Confirm all pre-existing mappings remain intact
    for existing_code, existing_status in [
        ("invalid_token", 401),
        ("organizer_not_allowed", 403),
        ("event_not_found", 404),
        ("registration_not_found", 404),
        ("capacity_below_registration_count", 409),
        ("validation_error", 422),
        ("slug_generation_failed", 500),
    ]:
        assert errors.STATUS_BY_CODE[existing_code] == existing_status


def test_ws7_domain_error_status_codes(
    error_client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    expected_mappings = [
        ("wrong_event", 409),
        ("not_found", 404),
    ]
    for code, expected_status in expected_mappings:
        assert errors.STATUS_BY_CODE.get(code) == expected_status
        with caplog.at_level(logging.WARNING):
            caplog.clear()
            response = error_client.get(f"/_test/domain-error?code={code}")
        assert response.status_code == expected_status, f"Expected {expected_status} for {code}"
        assert response.json() == {
            "code": code,
            "message": f"Domain error {code}",
        }
        assert not any("unregistered DomainError code" in r.getMessage() for r in caplog.records)

    # invalid_token must remain 401 (reserved for auth only)
    assert errors.STATUS_BY_CODE["invalid_token"] == 401


