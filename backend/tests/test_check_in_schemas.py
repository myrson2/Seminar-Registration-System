from datetime import datetime
import pytest
from pydantic import ValidationError

from app.schemas.check_in import CheckInAttendee, CheckInRequest, CheckInResult

VALID_UUID4 = "3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b"


def test_check_in_request_accepts_canonical_uuid4() -> None:
    req = CheckInRequest(token=VALID_UUID4)
    assert req.token == VALID_UUID4


@pytest.mark.parametrize(
    "bad_token",
    [
        "3F2B8C1E-4A5D-4E6F-8A9B-0C1D2E3F4A5B",  # uppercase
        "3f2b8c1e-4a5d-1e6f-8a9b-0c1d2e3f4a5b",  # UUIDv1
        "  3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b",  # leading whitespace
        "3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b  ",  # trailing whitespace
        "../3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b",  # traversal
        "",  # blank
        "not-a-uuid",  # random text
    ],
)
def test_check_in_request_rejects_non_canonical_tokens(bad_token: str) -> None:
    with pytest.raises(ValidationError):
        CheckInRequest(token=bad_token)


def test_check_in_request_forbids_extra_fields() -> None:
    with pytest.raises(ValidationError):
        CheckInRequest.model_validate({"token": VALID_UUID4, "extra": "forbidden"})


def test_check_in_result_shapes_and_excludes_qr_token() -> None:
    now = datetime(2026, 11, 28, 10, 20, 0)
    attendee = CheckInAttendee(
        full_name="Jane Doe",
        email="jane@example.com",
        checked_in_at=now,
    )
    result = CheckInResult(
        result="checked_in",
        checked_in_at=now,
        attendee=attendee,
    )
    dumped = result.model_dump()
    assert dumped["result"] == "checked_in"
    assert dumped["checked_in_at"] == now
    assert dumped["attendee"]["full_name"] == "Jane Doe"
    assert dumped["attendee"]["email"] == "jane@example.com"
    assert dumped["attendee"]["checked_in_at"] == now
    assert "qr_token" not in dumped
    assert "qr_token" not in dumped["attendee"]


def test_check_in_result_accepts_already_checked_in() -> None:
    now = datetime(2026, 11, 28, 10, 20, 0)
    attendee = CheckInAttendee(
        full_name="Jane Doe",
        email="jane@example.com",
        checked_in_at=now,
    )
    result = CheckInResult(
        result="already_checked_in",
        checked_in_at=now,
        attendee=attendee,
    )
    assert result.result == "already_checked_in"


def test_check_in_result_rejects_invalid_result_literal() -> None:
    now = datetime(2026, 11, 28, 10, 20, 0)
    attendee = CheckInAttendee(
        full_name="Jane Doe",
        email="jane@example.com",
        checked_in_at=now,
    )
    with pytest.raises(ValidationError):
        CheckInResult.model_validate(
            {
                "result": "unknown_status",
                "checked_in_at": now,
                "attendee": attendee,
            }
        )
