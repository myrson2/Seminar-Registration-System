from fastapi import APIRouter, BackgroundTasks, Depends, Request, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.registration import (
    PublicEventOut,
    RegistrationCreate,
    RegistrationReceipt,
)
from app.services import registration as registration_service
from app.services import ticket_delivery

router = APIRouter(prefix="/public", tags=["public"])


@router.get("/events/{slug}", response_model=PublicEventOut)
def get_public_event(
    slug: str,
    db: Session = Depends(get_db),
) -> PublicEventOut:
    return registration_service.get_public_event(db, slug)


@router.post(
    "/events/{slug}/registrations",
    response_model=RegistrationReceipt,
    status_code=status.HTTP_201_CREATED,
)
def register_for_public_event(
    slug: str,
    request: Request,
    payload: RegistrationCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> RegistrationReceipt:
    receipt = registration_service.register_attendee(db, slug, payload)
    background_tasks.add_task(
        ticket_delivery.deliver_by_registration_id,
        receipt.id,
        settings=getattr(request.app.state, "settings", None),
        db_factory=getattr(request.app.state, "session_factory", None),
    )
    return receipt
