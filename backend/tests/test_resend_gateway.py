import sys
import pytest
from app.core.config import Settings
from app.core.email import EmailMessage
from app.gateways.resend import ResendEmailGateway


def test_resend_gateway_send_payload(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        resend_api_key="re_valid_key_123",
        resend_from="tickets@seminar.example",
    )
    gateway = ResendEmailGateway(settings)
    msg = EmailMessage(
        to="attendee@example.com",
        subject="Your Ticket",
        html="<p>Test</p>",
        attachment_base64="ZHVtbXk=",
    )

    sent_payload = None

    class FakeEmails:
        @staticmethod
        def send(params: dict) -> dict:
            nonlocal sent_payload
            sent_payload = params
            return {"id": "email_123"}

    class FakeResend:
        api_key = None
        Emails = FakeEmails

    monkeypatch.setitem(sys.modules, "resend", FakeResend)

    gateway.send(msg)

    assert FakeResend.api_key == "re_valid_key_123"
    assert sent_payload == {
        "from": "tickets@seminar.example",
        "to": "attendee@example.com",
        "subject": "Your Ticket",
        "html": "<p>Test</p>",
        "attachments": [
            {
                "filename": "qrcode.png",
                "content": "ZHVtbXk=",
                "content_id": "qrcode",
            }
        ],
    }


def test_resend_gateway_propagates_exception(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        resend_api_key="re_valid_key_123",
    )
    gateway = ResendEmailGateway(settings)
    msg = EmailMessage(
        to="attendee@example.com",
        subject="Your Ticket",
        html="<p>Test</p>",
        attachment_base64="ZHVtbXk=",
    )

    class FailingEmails:
        @staticmethod
        def send(params: dict) -> None:
            raise ConnectionError("Resend API down")

    class FakeResend:
        api_key = None
        Emails = FailingEmails

    monkeypatch.setitem(sys.modules, "resend", FakeResend)

    with pytest.raises(ConnectionError):
        gateway.send(msg)
