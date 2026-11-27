from datetime import datetime
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi import FastAPI
from pydantic import ValidationError
from starlette.testclient import TestClient

from app.core.config import Settings
from app.core.errors import DomainError
from app.core.validation import EMAIL_RE, normalize_event_slug
from app.main import create_app
from app.schemas.registration import (
    PublicEventOut,
    RegistrationCreate,
    RegistrationReceipt,
)


def _valid_payload(**overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "full_name": "Jane Doe",
        "email": "jane@example.com",
        "organization": "Example Corp",
        "contact_number": "09123456789",
    }
    base.update(overrides)
    return base


def test_registration_create_normalizes_whitespace_and_email_case() -> None:
    raw = {
        "full_name": "  Jane Doe  ",
        "email": "  Jane@Example.com  ",
        "organization": "  Example Corp  ",
        "contact_number": "  123456789  ",
    }
    raw_copy = dict(raw)

    reg = RegistrationCreate(**raw)

    assert reg.full_name == "Jane Doe"
    assert reg.email == "jane@example.com"
    assert reg.organization == "Example Corp"
    assert reg.contact_number == "123456789"
    assert isinstance(reg.contact_number, str)
    # Caller's dict should not be mutated in place
    assert raw == raw_copy


@pytest.mark.parametrize("org_input", ["   ", "", None])
def test_registration_create_blank_organization_normalizes_to_none(
    org_input: str | None,
) -> None:
    reg = RegistrationCreate(**_valid_payload(organization=org_input))
    assert reg.organization is None


def test_registration_create_omitted_organization_defaults_to_none() -> None:
    payload = _valid_payload()
    payload.pop("organization")
    reg = RegistrationCreate(**payload)
    assert reg.organization is None


@pytest.mark.parametrize("field_name", ["full_name", "email", "contact_number"])
@pytest.mark.parametrize("blank_value", ["   ", ""])
def test_registration_create_rejects_whitespace_only_required_fields(
    field_name: str, blank_value: str
) -> None:
    with pytest.raises(ValidationError):
        RegistrationCreate(**_valid_payload(**{field_name: blank_value}))


@pytest.mark.parametrize(
    "bad_email",
    [
        "plainaddress",
        "missing@domain",
        "user @example.com",
        "@example.com",
        "user@.com",
        "user@domain.",
        "two@@example.com",
    ],
)
def test_registration_create_rejects_malformed_emails(bad_email: str) -> None:
    assert EMAIL_RE.fullmatch(bad_email) is None
    with pytest.raises(ValidationError):
        RegistrationCreate(**_valid_payload(email=bad_email))


@pytest.mark.parametrize(
    "extra_kwargs",
    [
        {"organizer_id": 1},
        {"qr_token": "must-not-be-accepted"},
        {"unknown_key": "unexpected"},
    ],
)
def test_registration_create_forbids_extra_fields(extra_kwargs: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        RegistrationCreate(**_valid_payload(**extra_kwargs))


def test_registration_create_enforces_max_lengths() -> None:
    # Exact boundary lengths succeed
    max_email = "a" * (255 - len("@example.com")) + "@example.com"
    assert len(max_email) == 255
    valid_max = RegistrationCreate(
        full_name="n" * 255,
        email=max_email,
        organization="o" * 255,
        contact_number="1" * 64,
    )
    assert len(valid_max.full_name) == 255
    assert len(valid_max.email) == 255
    assert valid_max.organization is not None and len(valid_max.organization) == 255
    assert len(valid_max.contact_number) == 64

    # Over-length values fail
    with pytest.raises(ValidationError):
        RegistrationCreate(**_valid_payload(full_name="n" * 256))

    over_email = "a" * (256 - len("@example.com")) + "@example.com"
    assert len(over_email) == 256
    with pytest.raises(ValidationError):
        RegistrationCreate(**_valid_payload(email=over_email))

    with pytest.raises(ValidationError):
        RegistrationCreate(**_valid_payload(organization="o" * 256))

    with pytest.raises(ValidationError):
        RegistrationCreate(**_valid_payload(contact_number="1" * 65))


@pytest.mark.parametrize("non_str_contact", [123456789, 0, True, ["123456789"]])
def test_registration_create_rejects_non_string_contact_number(
    non_str_contact: Any,
) -> None:
    with pytest.raises(ValidationError):
        RegistrationCreate(**_valid_payload(contact_number=non_str_contact))


def test_registration_create_non_dict_input_fails_cleanly() -> None:
    with pytest.raises(ValidationError):
        RegistrationCreate.model_validate("not-a-dict")


def test_normalize_event_slug_preserves_case_and_strips_whitespace() -> None:
    assert normalize_event_slug("  K7f2q9ab  ") == "K7f2q9ab"
    assert normalize_event_slug("AbCdEf12") == "AbCdEf12"


@pytest.mark.parametrize("blank_slug", ["   ", "", "\t\n"])
def test_normalize_event_slug_rejects_empty_or_whitespace(blank_slug: str) -> None:
    with pytest.raises(DomainError) as exc_info:
        normalize_event_slug(blank_slug)
    assert exc_info.value.code == "validation_error"
    assert exc_info.value.message == "Request validation failed"


def test_fastapi_endpoint_returns_422_validation_error_for_whitespace_and_slug(
    settings: Settings,
) -> None:
    app: FastAPI = create_app(settings)

    @app.post("/_test/register")
    def register_endpoint(payload: RegistrationCreate) -> dict[str, str]:
        return {"email": payload.email}

    @app.get("/_test/events/{slug}")
    def slug_endpoint(slug: str) -> dict[str, str]:
        return {"slug": normalize_event_slug(slug)}

    client = TestClient(app, raise_server_exceptions=False)

    for field_name in ("full_name", "email", "contact_number"):
        resp = client.post(
            "/_test/register",
            json=_valid_payload(**{field_name: "   "}),
        )
        assert resp.status_code == 422
        body = resp.json()
        assert body["code"] == "validation_error"
        assert body["message"] == "Request validation failed"

    slug_resp = client.get("/_test/events/%20%20%20")
    assert slug_resp.status_code == 422
    assert slug_resp.json()["code"] == "validation_error"


def test_public_event_out_excludes_sensitive_and_internal_fields() -> None:
    expected_fields = {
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
    assert set(PublicEventOut.model_fields.keys()) == expected_fields
    for forbidden in ("id", "organizer_id", "created_at", "updated_at", "registrations", "qr_token"):
        assert forbidden not in PublicEventOut.model_fields

    orm_like_event = SimpleNamespace(
        id=42,
        organizer_id=7,
        slug="K7f2q9ab",
        title="Public Seminar",
        description=None,
        location="Main Hall",
        starts_at=datetime(2026, 12, 5, 9, 0, 0),
        ends_at=datetime(2026, 12, 5, 12, 0, 0),
        capacity=100,
        status="open",
        registered_count=12,
        created_at=datetime(2026, 11, 27, 8, 0, 0),
        updated_at=datetime(2026, 11, 27, 8, 30, 0),
        registrations=[{"qr_token": "secret"}],
        qr_token="secret-token",
    )
    out = PublicEventOut.model_validate(orm_like_event)
    dumped = out.model_dump()
    assert set(dumped.keys()) == expected_fields
    assert dumped["slug"] == "K7f2q9ab"
    assert dumped["registered_count"] == 12
    for forbidden in ("id", "organizer_id", "created_at", "updated_at", "registrations", "qr_token"):
        assert forbidden not in dumped

    # Status must be Literal["open", "closed"]
    with pytest.raises(ValidationError):
        PublicEventOut(
            slug="K7f2q9ab",
            title="Public Seminar",
            location="Main Hall",
            starts_at=datetime(2026, 12, 5, 9, 0, 0),
            ends_at=datetime(2026, 12, 5, 12, 0, 0),
            capacity=100,
            status="draft",  # type: ignore[arg-type]
        )


def test_registration_receipt_excludes_qr_token_and_internal_fields() -> None:
    expected_fields = {
        "id",
        "full_name",
        "email",
        "event_title",
        "registered_at",
        "email_status",
    }
    assert set(RegistrationReceipt.model_fields.keys()) == expected_fields
    for forbidden in ("qr_token", "organizer_id", "event_id", "checked_in_at"):
        assert forbidden not in RegistrationReceipt.model_fields

    orm_like_receipt = SimpleNamespace(
        id=99,
        event_id=42,
        organizer_id=7,
        full_name="Jane Doe",
        email="jane@example.com",
        organization="Example Corp",
        contact_number="09123456789",
        qr_token="super-secret-qr-token",
        event_title="Public Seminar",
        registered_at=datetime(2026, 11, 27, 10, 0, 0),
        email_status="sent",
        checked_in_at=None,
    )
    receipt = RegistrationReceipt.model_validate(orm_like_receipt)
    dumped = receipt.model_dump()
    assert set(dumped.keys()) == expected_fields
    assert dumped["id"] == 99
    assert dumped["event_title"] == "Public Seminar"
    assert "qr_token" not in dumped
    assert "organizer_id" not in dumped
