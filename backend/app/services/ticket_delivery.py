from collections.abc import Callable
import logging
from pathlib import Path
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.email import EmailStatus, build_ticket_email
from app.core.errors import DomainError
from app.core.qr import ensure_qr_png
from app.db.session import SessionLocal
from app.gateways.resend import ResendEmailGateway
from app.models.event import Event
from app.models.registration import Registration
from app.repositories import tickets as tickets_repo

logger = logging.getLogger(__name__)


def is_placeholder_key(api_key: str | None) -> bool:
    cleaned = (api_key or "").strip()
    return not cleaned or cleaned.startswith("re_placeholder")


def deliver_ticket(
    db: Session,
    registration: Registration,
    event: Event,
    settings: Settings,
    gateway: ResendEmailGateway | None = None,
) -> EmailStatus:
    try:
        png_path = ensure_qr_png(Path(settings.upload_dir), registration.qr_token)
        if is_placeholder_key(settings.resend_api_key):
            logger.info(
                "ticket_email_skipped registration=%s event=%s url=/static/qrcodes/%s.png",
                registration.id,
                event.id,
                registration.qr_token,
            )
            status: EmailStatus = "skipped"
        else:
            active_gateway = gateway or ResendEmailGateway(settings)
            active_gateway.send(
                build_ticket_email(registration, event, settings, png_path.read_bytes())
            )
            status = "sent"
    except DomainError:
        raise
    except Exception as exc:
        logger.warning(
            "ticket_email_failed registration=%s event=%s type=%s",
            registration.id,
            event.id,
            type(exc).__name__,
        )
        status = "failed"

    tickets_repo.set_email_status(db, registration, status)
    db.commit()
    db.refresh(registration)
    return status


def deliver_by_registration_id(
    registration_id: int,
    settings: Settings | None = None,
    db_factory: Callable[[], Session] | None = None,
    db: Session | None = None,
    gateway: ResendEmailGateway | None = None,
) -> EmailStatus | None:
    active_settings = settings or get_settings()

    def run(active_db: Session) -> EmailStatus | None:
        registration = tickets_repo.get_registration(active_db, registration_id)
        if registration is None:
            raise DomainError("registration_not_found", "Registration not found")
        event = tickets_repo.get_event(active_db, registration.event_id)
        if event is None:
            raise DomainError("event_not_found", "Event not found")
        try:
            return deliver_ticket(active_db, registration, event, active_settings, gateway)
        except Exception as exc:
            logger.warning(
                "ticket_delivery_background_error registration=%s type=%s",
                registration_id,
                type(exc).__name__,
            )
            try:
                active_db.rollback()
                tickets_repo.set_email_status(active_db, registration, "failed")
                active_db.commit()
                active_db.refresh(registration)
                return "failed"
            except Exception:
                active_db.rollback()
                return None

    try:
        if db is not None:
            return run(db)
        active_factory = db_factory or SessionLocal
        with active_factory() as active_db:
            return run(active_db)
    except Exception as exc:
        logger.warning(
            "ticket_delivery_background_error registration=%s type=%s",
            registration_id,
            type(exc).__name__,
        )
        return None
