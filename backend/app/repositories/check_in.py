from datetime import datetime
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.models.registration import Registration


def get_registration_by_token(db: Session, token: str) -> Registration | None:
    return db.scalar(select(Registration).where(Registration.qr_token == token))


def claim_check_in(
    db: Session,
    registration_id: int,
    checked_in_at: datetime,
) -> tuple[bool, datetime]:
    try:
        result = db.execute(
            update(Registration)
            .where(
                Registration.id == registration_id,
                Registration.checked_in_at.is_(None),
            )
            .values(checked_in_at=checked_in_at)
            .execution_options(synchronize_session=False)
        )
        if result.rowcount == 1:
            db.commit()
            return True, checked_in_at
    except Exception:
        db.rollback()
        raise

    db.rollback()
    stored = db.scalar(
        select(Registration.checked_in_at).where(Registration.id == registration_id)
    )
    if stored is None:
        raise DomainError("internal_error", "Internal server error")
    return False, stored
