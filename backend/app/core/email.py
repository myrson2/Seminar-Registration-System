import logging
from typing import Literal

from app.core.config import Settings, get_settings
from app.models.event import Event
from app.models.registration import Registration

logger = logging.getLogger(__name__)

EmailStatus = Literal["pending", "sent", "failed", "skipped"]


def send_ticket_email(
    registration: Registration,
    event: Event,
    settings: Settings | None = None,
) -> EmailStatus:
    if settings is None:
        settings = get_settings()

    if (
        not settings.resend_api_key
        or settings.resend_api_key == "re_placeholder_api_key"
        or settings.resend_api_key.startswith("re_placeholder")
    ):
        logger.info(
            "RESEND_API_KEY not configured; skipping email for registration=%s event=%s",
            registration.id,
            event.id,
        )
        return "skipped"

    try:
        import resend

        resend.api_key = settings.resend_api_key
        sender = settings.resend_from or "onboarding@resend.dev"

        resend.Emails.send({
            "from": sender,
            "to": registration.email,
            "subject": f"Your ticket for {event.title}",
            "html": f"<p>Hello {registration.full_name}, here is your ticket for {event.title}.</p>",
        })
        return "sent"
    except Exception as exc:
        logger.error(
            "Failed to send ticket email to %s for event %s: %s",
            registration.email,
            event.id,
            exc,
        )
        return "failed"
