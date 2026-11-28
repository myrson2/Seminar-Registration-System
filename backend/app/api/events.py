from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.auth import get_current_organizer
from app.db.session import get_db
from app.models.organizer import Organizer
from app.schemas.check_in import CheckInRequest, CheckInResult
from app.schemas.event import (
    AttendeeOut,
    EventCreate,
    EventOut,
    EventSummary,
    EventUpdate,
    ResendOut,
)
from app.services import check_in as check_in_service
from app.services import events as event_service

router = APIRouter(prefix="/events", tags=["events"])


@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    organizer: Organizer = Depends(get_current_organizer),
    db: Session = Depends(get_db),
) -> EventOut:
    event, count = event_service.create_event(db, organizer.id, payload)
    out = EventOut.model_validate(event)
    out.registered_count = count
    return out


@router.get("", response_model=list[EventSummary])
def list_events(
    organizer: Organizer = Depends(get_current_organizer),
    db: Session = Depends(get_db),
) -> list[EventSummary]:
    rows = event_service.list_events(db, organizer.id)
    summaries = []
    for event, count in rows:
        summary = EventSummary.model_validate(event)
        summary.registered_count = count
        summaries.append(summary)
    return summaries


@router.get("/{event_id}", response_model=EventOut)
def get_event(
    event_id: int,
    organizer: Organizer = Depends(get_current_organizer),
    db: Session = Depends(get_db),
) -> EventOut:
    event, count = event_service.get_event(db, event_id, organizer.id)
    out = EventOut.model_validate(event)
    out.registered_count = count
    return out


@router.patch("/{event_id}", response_model=EventOut)
def patch_event(
    event_id: int,
    patch: EventUpdate,
    organizer: Organizer = Depends(get_current_organizer),
    db: Session = Depends(get_db),
) -> EventOut:
    event, count = event_service.update_event(db, event_id, organizer.id, patch)
    out = EventOut.model_validate(event)
    out.registered_count = count
    return out


@router.post("/{event_id}/open", response_model=EventOut)
def open_event(
    event_id: int,
    organizer: Organizer = Depends(get_current_organizer),
    db: Session = Depends(get_db),
) -> EventOut:
    event, count = event_service.set_event_status(db, event_id, organizer.id, "open")
    out = EventOut.model_validate(event)
    out.registered_count = count
    return out


@router.post("/{event_id}/close", response_model=EventOut)
def close_event(
    event_id: int,
    organizer: Organizer = Depends(get_current_organizer),
    db: Session = Depends(get_db),
) -> EventOut:
    event, count = event_service.set_event_status(db, event_id, organizer.id, "closed")
    out = EventOut.model_validate(event)
    out.registered_count = count
    return out


@router.get("/{event_id}/registrations", response_model=list[AttendeeOut])
def list_event_registrations(
    event_id: int,
    organizer: Organizer = Depends(get_current_organizer),
    db: Session = Depends(get_db),
) -> list[AttendeeOut]:
    registrations = event_service.list_attendees(db, event_id, organizer.id)
    return [AttendeeOut.model_validate(r) for r in registrations]


@router.post("/{event_id}/registrations/{registration_id}/resend", response_model=ResendOut)
def resend_ticket(
    event_id: int,
    registration_id: int,
    request: Request,
    organizer: Organizer = Depends(get_current_organizer),
    db: Session = Depends(get_db),
) -> ResendOut:
    settings = getattr(request.app.state, "settings", None)
    rid, status_result = event_service.resend_ticket(
        db, event_id, registration_id, organizer.id, settings=settings
    )
    return ResendOut(registration_id=rid, email_status=status_result)


@router.post("/{event_id}/check-in", response_model=CheckInResult)
def check_in_for_event(
    event_id: int,
    payload: CheckInRequest,
    db: Session = Depends(get_db),
    organizer: Organizer = Depends(get_current_organizer),
) -> CheckInResult:
    return check_in_service.check_in_attendee(
        db, event_id, organizer.id, payload.token
    )

