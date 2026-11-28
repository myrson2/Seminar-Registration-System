from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.core.auth import get_current_organizer
from app.models.organizer import Organizer

router = APIRouter(prefix="/auth", tags=["auth"])


class CurrentOrganizerResponse(BaseModel):
    id: int
    email: str


@router.get("/me", response_model=CurrentOrganizerResponse)
def get_me(organizer: Organizer = Depends(get_current_organizer)) -> CurrentOrganizerResponse:
    return CurrentOrganizerResponse(id=organizer.id, email=organizer.email)
