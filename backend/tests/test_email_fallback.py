from datetime import datetime
import logging
from pathlib import Path
import pytest
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.gateways.resend import ResendEmailGateway
from app.models.event import Event
from app.models.organizer import Organizer
from app.models.registration import Registration
from app.services import ticket_delivery

CANONICAL_UUID = "550e8400-e29b-41d4-a716-446655440000"


def _seed_event_and_reg(db_session: Session) -> tuple[Event, Registration]:
    org = Organizer(firebase_uid="uid_fallback", email="fb@example.com")
    db_session.add(org)
    db_session.commit()

    event = Event(
        organizer_id=org.id,
        title="Test Event",
        slug="testslug",
        location="Room 101",
        starts_at=datetime(2026, 12, 10, 9, 0),
        ends_at=datetime(2026, 12, 10, 11, 0),
        capacity=50,
        status="open",
    )
    db_session.add(event)
    db_session.commit()

    reg = Registration(
        event_id=event.id,
        full_name="Alice",
        email="alice@example.com",
        contact_number="123",
        qr_token=CANONICAL_UUID,
        email_status="pending",
    )
    db_session.add(reg)
    db_session.commit()
    db_session.refresh(reg)
    return event, reg


def test_send_ticket_email_fallback_when_no_api_key(
    db_session: Session, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    event, reg = _seed_event_and_reg(db_session)
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        upload_dir=str(tmp_path / "qrcodes"),
        resend_api_key=None,
    )

    with caplog.at_level(logging.INFO):
        status = ticket_delivery.deliver_ticket(db_session, reg, event, settings)

    assert status == "skipped"
    assert "ticket_email_skipped" in caplog.text


def test_send_ticket_email_fallback_on_placeholder_key(
    db_session: Session, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    event, reg = _seed_event_and_reg(db_session)
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        upload_dir=str(tmp_path / "qrcodes"),
        resend_api_key="re_placeholder_api_key",
    )

    with caplog.at_level(logging.INFO):
        status = ticket_delivery.deliver_ticket(db_session, reg, event, settings)
    assert status == "skipped"


def test_send_ticket_email_failure_never_raises(
    db_session: Session, tmp_path: Path
) -> None:
    event, reg = _seed_event_and_reg(db_session)
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        upload_dir=str(tmp_path / "qrcodes"),
        resend_api_key="re_real_key_format_123",
        resend_from="tickets@seminar.example",
    )

    class FailingGateway(ResendEmailGateway):
        def send(self, *args, **kwargs):
            raise RuntimeError("Resend service connection error")

    status = ticket_delivery.deliver_ticket(
        db_session, reg, event, settings, gateway=FailingGateway(settings)
    )
    assert status == "failed"
