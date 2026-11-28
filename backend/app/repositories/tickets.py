from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.email import EmailStatus
from app.models.event import Event
from app.models.registration import Registration


def get_registration(db: Session, registration_id: int) -> Registration | None:
    return db.scalar(
        select(Registration).where(Registration.id == registration_id)
    )


def get_event(db: Session, event_id: int) -> Event | None:
    return db.scalar(
        select(Event).where(Event.id == event_id)
    )


def set_email_status(
    db: Session, registration: Registration, status: EmailStatus
) -> None:
    registration.email_status = status
