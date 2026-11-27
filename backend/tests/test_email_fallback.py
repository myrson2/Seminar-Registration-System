import logging
import sys
import pytest

from app.core.config import Settings
from app.core.email import send_ticket_email
from app.models.event import Event
from app.models.registration import Registration


def test_send_ticket_email_fallback_when_no_api_key(caplog: pytest.LogCaptureFixture) -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        resend_api_key=None,
    )
    event = Event(id=1, title="Test Event", slug="testslug")
    reg = Registration(
        id=10,
        event_id=1,
        full_name="Alice",
        email="alice@example.com",
        contact_number="123",
        qr_token="qr-token",
    )

    with caplog.at_level(logging.INFO):
        status = send_ticket_email(reg, event, settings=settings)

    assert status == "skipped"
    assert "RESEND_API_KEY not configured" in caplog.text or "fallback" in caplog.text.lower()


def test_send_ticket_email_fallback_on_placeholder_key(caplog: pytest.LogCaptureFixture) -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        resend_api_key="re_placeholder_api_key",
    )
    event = Event(id=1, title="Test Event", slug="testslug")
    reg = Registration(
        id=10,
        event_id=1,
        full_name="Alice",
        email="alice@example.com",
        contact_number="123",
        qr_token="qr-token",
    )

    status = send_ticket_email(reg, event, settings=settings)
    assert status == "skipped"


def test_send_ticket_email_failure_never_raises(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        resend_api_key="re_real_key_format_123",
        resend_from="tickets@seminar.example",
    )
    event = Event(id=1, title="Test Event", slug="testslug")
    reg = Registration(
        id=10,
        event_id=1,
        full_name="Alice",
        email="alice@example.com",
        contact_number="123",
        qr_token="qr-token",
    )

    class MockEmails:
        @staticmethod
        def send(*args, **kwargs):
            raise RuntimeError("Resend service connection error")

    class MockResend:
        api_key = None
        Emails = MockEmails

    monkeypatch.setitem(sys.modules, "resend", MockResend)

    status = send_ticket_email(reg, event, settings=settings)
    assert status == "failed"
