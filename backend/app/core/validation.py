import re
from typing import Any

from app.core.errors import DomainError

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def normalize_event_slug(value: str) -> str:
    raw = value.strip()
    if not raw:
        raise DomainError("validation_error", "Request validation failed")
    return raw


def normalize_public_registration_fields(data: dict[str, Any]) -> dict[str, Any]:
    clean = dict(data)
    for name in ("full_name", "email", "contact_number"):
        if isinstance(clean.get(name), str):
            clean[name] = clean[name].strip()
    if isinstance(clean.get("email"), str):
        clean["email"] = clean["email"].lower()
    if isinstance(clean.get("organization"), str):
        clean["organization"] = clean["organization"].strip() or None
    return clean
