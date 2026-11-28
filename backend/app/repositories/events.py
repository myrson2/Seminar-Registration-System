from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.models.event import Event
from app.models.registration import Registration
from app.schemas.event import EventCreate, EventUpdate


def get_owned_event(db: Session, event_id: int, organizer_id: int) -> Event:
    stmt = select(Event).where(
        Event.id == event_id,
        Event.organizer_id == organizer_id,
    )
    event = db.scalar(stmt)
    if event is None:
        raise DomainError("event_not_found", "Event not found")
    return event


def get_event_with_count(db: Session, event_id: int, organizer_id: int) -> tuple[Event, int]:
    stmt = (
        select(Event, func.count(Registration.id).label("registered_count"))
        .outerjoin(Registration, Registration.event_id == Event.id)
        .where(Event.id == event_id, Event.organizer_id == organizer_id)
        .group_by(Event.id)
    )
    row = db.execute(stmt).one_or_none()
    if row is None:
        raise DomainError("event_not_found", "Event not found")
    return row[0], int(row[1])


def list_events_with_count(db: Session, organizer_id: int) -> list[tuple[Event, int]]:
    stmt = (
        select(Event, func.count(Registration.id).label("registered_count"))
        .outerjoin(Registration, Registration.event_id == Event.id)
        .where(Event.organizer_id == organizer_id)
        .group_by(Event.id)
        .order_by(Event.starts_at.asc(), Event.id.asc())
    )
    rows = db.execute(stmt).all()
    return [(row[0], int(row[1])) for row in rows]


def create_event(
    db: Session, organizer_id: int, payload: EventCreate, slug: str
) -> Event:
    event = Event(
        organizer_id=organizer_id,
        slug=slug,
        title=payload.title,
        description=payload.description,
        location=payload.location,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        capacity=payload.capacity,
        status="open",
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def update_event(db: Session, event: Event, patch: EventUpdate) -> Event:
    if patch.title is not None:
        event.title = patch.title
    if patch.description is not None:
        event.description = patch.description
    if patch.location is not None:
        event.location = patch.location
    if patch.starts_at is not None:
        event.starts_at = patch.starts_at
    if patch.ends_at is not None:
        event.ends_at = patch.ends_at
    if patch.capacity is not None:
        event.capacity = patch.capacity
    if patch.status is not None:
        event.status = patch.status

    db.commit()
    db.refresh(event)
    return event


def get_registration_count(db: Session, event_id: int) -> int:
    stmt = select(func.count(Registration.id)).where(Registration.event_id == event_id)
    return int(db.scalar(stmt) or 0)


def get_event_registration(
    db: Session, event_id: int, registration_id: int
) -> Registration:
    stmt = select(Registration).where(
        Registration.id == registration_id,
        Registration.event_id == event_id,
    )
    reg = db.scalar(stmt)
    if reg is None:
        raise DomainError("registration_not_found", "Registration not found")
    return reg


def list_registrations(db: Session, event_id: int) -> list[Registration]:
    stmt = (
        select(Registration)
        .where(Registration.event_id == event_id)
        .order_by(Registration.registered_at.asc(), Registration.id.asc())
    )
    return list(db.scalars(stmt).all())
