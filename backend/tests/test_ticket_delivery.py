from datetime import datetime
import logging
from pathlib import Path
import pytest
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.email import EmailMessage
from app.core.errors import DomainError
from app.gateways.resend import ResendEmailGateway
from app.models.event import Event
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.services import ticket_delivery

CANONICAL_UUID = "550e8400-e29b-41d4-a716-446655440000"


class FakeSuccessGateway(ResendEmailGateway):
    def __init__(self, settings: Settings) -> None:
        super().__init__(settings)
        self.sent_messages: list[EmailMessage] = []

    def send(self, message: EmailMessage) -> None:
        self.sent_messages.append(message)


class FakeFailingGateway(ResendEmailGateway):
    def send(self, message: EmailMessage) -> None:
        raise RuntimeError("Resend service connection error")


def _seed_test_data(db_session: Session) -> tuple[Event, Registration]:
    org = Organizer(firebase_uid="uid_deliv", email="org_deliv@example.com")
    db_session.add(org)
    db_session.commit()

    event = Event(
        organizer_id=org.id,
        title="Delivery Event",
        slug="deliv001",
        location="Hall A",
        starts_at=datetime(2026, 12, 10, 9, 0),
        ends_at=datetime(2026, 12, 10, 11, 0),
        capacity=50,
        status="open",
    )
    db_session.add(event)
    db_session.commit()

    reg = Registration(
        event_id=event.id,
        full_name="Delivery Attendee",
        email="attendee@example.com",
        contact_number="123456789",
        qr_token=CANONICAL_UUID,
        email_status="pending",
    )
    db_session.add(reg)
    db_session.commit()
    db_session.refresh(reg)
    return event, reg


def test_deliver_ticket_skipped_on_placeholder_key(
    db_session: Session, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    event, reg = _seed_test_data(db_session)
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        upload_dir=str(tmp_path / "qrcodes"),
        resend_api_key="re_placeholder_api_key",
    )

    with caplog.at_level(logging.INFO, logger="app.services.ticket_delivery"):
        status = ticket_delivery.deliver_ticket(db_session, reg, event, settings)
    assert status == "skipped"
    db_session.refresh(reg)
    assert reg.email_status == "skipped"

    # PNG file should be created
    png_path = tmp_path / "qrcodes" / f"{CANONICAL_UUID}.png"
    assert png_path.exists()

    assert "ticket_email_skipped" in caplog.text


def test_deliver_ticket_sent_on_success(
    db_session: Session, tmp_path: Path
) -> None:
    event, reg = _seed_test_data(db_session)
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        upload_dir=str(tmp_path / "qrcodes"),
        resend_api_key="re_real_key_123",
    )
    fake_gateway = FakeSuccessGateway(settings)

    status = ticket_delivery.deliver_ticket(
        db_session, reg, event, settings, gateway=fake_gateway
    )
    assert status == "sent"
    db_session.refresh(reg)
    assert reg.email_status == "sent"
    assert len(fake_gateway.sent_messages) == 1


def test_deliver_ticket_failed_on_gateway_error(
    db_session: Session, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    event, reg = _seed_test_data(db_session)
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        upload_dir=str(tmp_path / "qrcodes"),
        resend_api_key="re_real_key_123",
    )
    failing_gateway = FakeFailingGateway(settings)

    with caplog.at_level(logging.WARNING, logger="app.services.ticket_delivery"):
        status = ticket_delivery.deliver_ticket(
            db_session, reg, event, settings, gateway=failing_gateway
        )
    assert status == "failed"
    db_session.refresh(reg)
    assert reg.email_status == "failed"
    assert "ticket_email_failed" in caplog.text
    assert "RuntimeError" in caplog.text


def test_deliver_ticket_raises_domain_error_on_invalid_token(
    db_session: Session, tmp_path: Path
) -> None:
    event, reg = _seed_test_data(db_session)
    reg.qr_token = "invalid-token"
    db_session.commit()

    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        upload_dir=str(tmp_path / "qrcodes"),
        resend_api_key="re_placeholder_api_key",
    )

    with pytest.raises(DomainError) as exc_info:
        ticket_delivery.deliver_ticket(db_session, reg, event, settings)
    assert exc_info.value.code == "internal_error"


def test_deliver_by_registration_id_background_wrapper_guards_exceptions(
    db_session: Session, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    event, reg = _seed_test_data(db_session)
    reg.qr_token = "invalid-token"
    db_session.commit()

    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        upload_dir=str(tmp_path / "qrcodes"),
        resend_api_key="re_placeholder_api_key",
    )

    # In background mode, DomainError is caught, best-effort sets "failed", and does NOT re-raise
    with caplog.at_level(logging.WARNING, logger="app.services.ticket_delivery"):
        result = ticket_delivery.deliver_by_registration_id(
            reg.id, settings=settings, db=db_session
        )
    assert result == "failed"
    db_session.refresh(reg)
    assert reg.email_status == "failed"
    assert "ticket_delivery_background_error" in caplog.text
