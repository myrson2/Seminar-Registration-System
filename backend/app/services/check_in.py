from datetime import datetime
from typing import Literal
from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.repositories import check_in as check_in_repo
from app.repositories import events as event_repo
from app.schemas.check_in import CheckInAttendee, CheckInResult


def build_result(
    result_name: Literal["checked_in", "already_checked_in"],
    checked_in_at: datetime,
    full_name: str,
    email: str,
) -> CheckInResult:
    return CheckInResult(
        result=result_name,
        checked_in_at=checked_in_at,
        attendee=CheckInAttendee(
            full_name=full_name,
            email=email,
            checked_in_at=checked_in_at,
        ),
    )


def check_in_attendee(
    db: Session,
    event_id: int,
    organizer_id: int,
    token: str,
    now: datetime | None = None,
) -> CheckInResult:
    if now is not None and now.tzinfo is not None:
        raise ValueError("now must be a naive local datetime without timezone offset")

    event_repo.get_owned_event(db, event_id, organizer_id)
    registration = check_in_repo.get_registration_by_token(db, token)

    if registration is None:
        raise DomainError("not_found", "QR token not found")
    if registration.event_id != event_id:
        raise DomainError("wrong_event", "QR token belongs to another event")

    # Capture scalar fields before commit/rollback expires ORM instance
    reg_id = registration.id
    full_name = registration.full_name
    email = registration.email
    existing_checked_in_at = registration.checked_in_at

    if existing_checked_in_at is not None:
        return build_result("already_checked_in", existing_checked_in_at, full_name, email)

    effective_now = (now if now is not None else datetime.now()).replace(microsecond=0)
    claimed, stored_at = check_in_repo.claim_check_in(db, reg_id, effective_now)
    result_name: Literal["checked_in", "already_checked_in"] = (
        "checked_in" if claimed else "already_checked_in"
    )
    return build_result(result_name, stored_at, full_name, email)
