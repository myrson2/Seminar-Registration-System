from typing import Any

from sqlalchemy import Select, func, select
from sqlalchemy.engine import Row
from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.registration import Registration
from app.schemas.registration import RegistrationCreate

PUBLIC_EVENT_COLUMNS = (
    Event.slug,
    Event.title,
    Event.description,
    Event.location,
    Event.starts_at,
    Event.ends_at,
    Event.capacity,
    Event.status,
)


def get_public_event_with_count(db: Session, raw_slug: str) -> Row[Any] | None:
    count = func.count(Registration.id).label("registered_count")
    stmt = (
        select(*PUBLIC_EVENT_COLUMNS, count)
        .outerjoin(Registration, Registration.event_id == Event.id)
        .where(Event.slug == raw_slug)
        .group_by(Event.id)
    )
    row = db.execute(stmt).one_or_none()
    if row is None or row[0] != raw_slug:
        return None
    return row


def build_lock_event_stmt(raw_slug: str) -> Select[tuple[Event]]:
    return select(Event).where(Event.slug == raw_slug).with_for_update()


def lock_event_for_registration(db: Session, raw_slug: str) -> Event | None:
    stmt = build_lock_event_stmt(raw_slug)
    event = db.scalar(stmt)
    if event is None or event.slug != raw_slug:
        return None
    return event


def get_registration_count(db: Session, event_id: int) -> int:
    return int(
        db.scalar(
            select(func.count(Registration.id)).where(Registration.event_id == event_id)
        )
        or 0
    )


def find_registration_id_by_email(
    db: Session, event_id: int, email: str
) -> int | None:
    return db.scalar(
        select(Registration.id).where(
            Registration.event_id == event_id,
            Registration.email == email,
        )
    )


def add_registration(
    db: Session, event_id: int, payload: RegistrationCreate, qr_token: str
) -> Registration:
    registration = Registration(
        event_id=event_id,
        full_name=payload.full_name,
        email=payload.email,
        organization=payload.organization,
        contact_number=payload.contact_number,
        qr_token=qr_token,
        email_status="pending",
    )
    db.add(registration)
    db.flush()
    return registration
