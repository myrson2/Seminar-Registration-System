from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import DomainError
from app.core.firebase import verify_firebase_token
from app.db.session import get_db
from app.models.organizer import Organizer


def check_allowlist(email: str, allowlist: list[str] | None) -> bool:
    if not allowlist:
        return True
    return email.strip().lower() in {e.strip().lower() for e in allowlist}


def get_current_organizer(
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Organizer:
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="invalid_token")

    token = auth_header[7:].strip()
    if not token:
        raise HTTPException(status_code=401, detail="invalid_token")

    try:
        claims = verify_firebase_token(token)
    except DomainError:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="invalid_token")

    if claims.get("email_verified") is not True:
        raise HTTPException(status_code=401, detail="invalid_token")

    raw_email = claims.get("email", "")
    email = raw_email.strip().lower()
    uid = claims.get("uid", "")

    if not email or not uid:
        raise HTTPException(status_code=401, detail="invalid_token")

    if not check_allowlist(email, settings.organizer_allowlist):
        raise DomainError("organizer_not_allowed", "Organizer email is not in the allowlist")

    organizer = db.scalar(select(Organizer).where(Organizer.firebase_uid == uid))
    if organizer:
        if organizer.email != email:
            organizer.email = email
            db.commit()
            db.refresh(organizer)
    else:
        organizer = Organizer(firebase_uid=uid, email=email)
        db.add(organizer)
        db.commit()
        db.refresh(organizer)

    return organizer
