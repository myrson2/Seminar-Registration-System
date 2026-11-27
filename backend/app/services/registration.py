import uuid

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.core.validation import normalize_event_slug
from app.repositories import public as public_repo
from app.schemas.registration import (
    PublicEventOut,
    RegistrationCreate,
    RegistrationReceipt,
)


def get_public_event(db: Session, slug: str) -> PublicEventOut:
    raw_slug = normalize_event_slug(slug)
    row = public_repo.get_public_event_with_count(db, raw_slug)
    if row is None:
        raise DomainError("event_not_found", "Event not found")
    return PublicEventOut.model_validate(row._mapping)


def register_attendee(
    db: Session, slug: str, payload: RegistrationCreate
) -> RegistrationReceipt:
    raw_slug = normalize_event_slug(slug)
    try:
        event = public_repo.lock_event_for_registration(db, raw_slug)
        if event is None:
            raise DomainError("event_not_found", "Event not found")
        if (
            public_repo.find_registration_id_by_email(db, event.id, payload.email)
            is not None
        ):
            raise DomainError(
                "already_registered", "Email is already registered for this event"
            )
        if event.status != "open":
            raise DomainError("event_closed", "Event is closed")
        if public_repo.get_registration_count(db, event.id) >= event.capacity:
            raise DomainError("event_full", "Event has reached maximum capacity")

        event_title = event.title
        try:
            with db.begin_nested():
                registration = public_repo.add_registration(
                    db, event.id, payload, str(uuid.uuid4())
                )
        except IntegrityError as exc:
            if (
                public_repo.find_registration_id_by_email(db, event.id, payload.email)
                is not None
            ):
                raise DomainError(
                    "already_registered",
                    "Email is already registered for this event",
                ) from exc
            raise DomainError("internal_error", "Internal server error") from exc

        db.commit()
        db.refresh(registration)
        return RegistrationReceipt(
            id=registration.id,
            full_name=registration.full_name,
            email=registration.email,
            event_title=event_title,
            registered_at=registration.registered_at,
            email_status=registration.email_status,
        )
    except Exception:
        db.rollback()
        raise
