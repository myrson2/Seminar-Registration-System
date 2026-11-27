from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.registration import (
    PublicEventOut,
    RegistrationCreate,
    RegistrationReceipt,
)
from app.services import registration as registration_service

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
    payload: RegistrationCreate,
    db: Session = Depends(get_db),
) -> RegistrationReceipt:
    return registration_service.register_attendee(db, slug, payload)
