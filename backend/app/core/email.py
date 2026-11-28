import base64
from dataclasses import dataclass
from html import escape
import logging
from typing import Literal

from app.core.config import Settings, get_settings
from app.models.event import Event
from app.models.registration import Registration

logger = logging.getLogger(__name__)

EmailStatus = Literal["pending", "sent", "failed", "skipped"]


@dataclass(frozen=True)
class EmailMessage:
    to: str
    subject: str
    html: str
    attachment_base64: str


def build_ticket_email(
    registration: Registration,
    event: Event,
    settings: Settings,
    png_bytes: bytes,
) -> EmailMessage:
    url = f"{settings.app_base_url}/static/qrcodes/{registration.qr_token}.png"
    name = escape(registration.full_name)
    title = escape(event.title)
    location = escape(event.location)
    safe_url = escape(url, quote=True)
    html = (
        f"<h1>Your ticket for {title}</h1>"
        f"<p>Hello {name},</p>"
        f"<p>{title}<br>{location}</p>"
        f"<p>{event.starts_at:%Y-%m-%d %H:%M} - {event.ends_at:%Y-%m-%d %H:%M}</p>"
        f'<img src="cid:qrcode" alt="Ticket QR code">'
        f'<p><a href="{safe_url}">Open QR image</a></p>'
        f"<p>Show this QR at check-in.</p>"
    )
    return EmailMessage(
        to=registration.email,
        subject=f"Your ticket for {event.title}",
        html=html,
        attachment_base64=base64.b64encode(png_bytes).decode("ascii"),
    )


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
