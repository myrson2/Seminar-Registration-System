import base64
from datetime import datetime
from app.core.config import Settings
from app.core.email import build_ticket_email, EmailMessage
from app.models.event import Event
from app.models.registration import Registration

CANONICAL_UUID = "550e8400-e29b-41d4-a716-446655440000"
DUMMY_PNG_BYTES = b"\x89PNG\r\n\x1a\nfakeqrbytes"


def test_build_ticket_email_escaping_and_content() -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        app_base_url="http://127.0.0.1:5173",
    )
    event = Event(
        id=10,
        title="Research <Seminar> & Talk",
        location="Room 101 <North>",
        starts_at=datetime(2026, 12, 5, 9, 0),
        ends_at=datetime(2026, 12, 5, 12, 0),
        slug="k7f2q9ab",
    )
    reg = Registration(
        id=100,
        event_id=10,
        full_name="<Alice> & Bob",
        email="alice@example.com",
        contact_number="123456789",
        qr_token=CANONICAL_UUID,
        email_status="pending",
    )

    msg = build_ticket_email(reg, event, settings, DUMMY_PNG_BYTES)

    assert isinstance(msg, EmailMessage)
    assert msg.to == "alice@example.com"
    assert msg.subject == "Your ticket for Research <Seminar> & Talk"
    assert msg.attachment_base64 == base64.b64encode(DUMMY_PNG_BYTES).decode("ascii")

    # Escaped fields
    assert "&lt;Alice&gt; &amp; Bob" in msg.html
    assert "Research &lt;Seminar&gt; &amp; Talk" in msg.html
    assert "Room 101 &lt;North&gt;" in msg.html
    assert "2026-12-05 09:00 - 2026-12-05 12:00" in msg.html
    assert '<img src="cid:qrcode"' in msg.html

    expected_url = f"http://127.0.0.1:5173/static/qrcodes/{CANONICAL_UUID}.png"
    assert f'href="{expected_url}"' in msg.html
    assert "//static" not in msg.html  # no double slash
