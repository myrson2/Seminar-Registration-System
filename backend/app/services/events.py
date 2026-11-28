import random
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.core.slug import generate_slug
from app.models.event import Event
from app.models.registration import Registration
from app.repositories import events as event_repo
from app.schemas.event import EventCreate, EventUpdate


def validate_schedule(event: Event, patch: EventUpdate) -> None:
    starts_at = patch.starts_at if patch.starts_at is not None else event.starts_at
    ends_at = patch.ends_at if patch.ends_at is not None else event.ends_at
    if starts_at is None or ends_at is None or starts_at >= ends_at:
        raise DomainError("validation_error", "starts_at must be strictly before ends_at")


def create_event(
    db: Session,
    organizer_id: int,
    payload: EventCreate,
    rng: random.Random | None = None,
) -> tuple[Event, int]:
    for _ in range(10):
        slug = generate_slug(rng)
        try:
            event = event_repo.create_event(db, organizer_id, payload, slug)
            return event, 0
        except IntegrityError:
            db.rollback()
            continue
    raise DomainError("slug_generation_failed", "Unable to generate a unique event slug")


def list_events(db: Session, organizer_id: int) -> list[tuple[Event, int]]:
    return event_repo.list_events_with_count(db, organizer_id)


def get_event(db: Session, event_id: int, organizer_id: int) -> tuple[Event, int]:
    return event_repo.get_event_with_count(db, event_id, organizer_id)


def update_event(
    db: Session, event_id: int, organizer_id: int, patch: EventUpdate
) -> tuple[Event, int]:
    event = event_repo.get_owned_event(db, event_id, organizer_id)
    validate_schedule(event, patch)

    if patch.capacity is not None:
        current_count = event_repo.get_registration_count(db, event.id)
        if patch.capacity < current_count:
            raise DomainError(
                "capacity_below_registration_count",
                "Capacity cannot be lowered below current registration count",
            )

    updated_event = event_repo.update_event(db, event, patch)
    current_count = event_repo.get_registration_count(db, updated_event.id)
    return updated_event, current_count


def set_event_status(
    db: Session, event_id: int, organizer_id: int, status: str
) -> tuple[Event, int]:
    event = event_repo.get_owned_event(db, event_id, organizer_id)
    if event.status != status:
        event.status = status
        db.commit()
        db.refresh(event)
    count = event_repo.get_registration_count(db, event.id)
    return event, count


def list_attendees(
    db: Session, event_id: int, organizer_id: int
) -> list[Registration]:
    event = event_repo.get_owned_event(db, event_id, organizer_id)
    return event_repo.list_registrations(db, event.id)


def resend_ticket(
    db: Session,
    event_id: int,
    registration_id: int,
    organizer_id: int,
    settings: Settings | None = None,
) -> tuple[int, str]:
    from app.core.config import get_settings
    from app.services.ticket_delivery import deliver_ticket

    active_settings = settings or get_settings()
    event = event_repo.get_owned_event(db, event_id, organizer_id)
    registration = event_repo.get_event_registration(db, event.id, registration_id)
    status = deliver_ticket(db, registration, event, active_settings)

    return registration.id, status
