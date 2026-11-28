# WS6 QR & Email — Implementation

**Feature folder:** `specs/feature/2026-11-27-ws6-qr-email/`
**Milestone:** M1 — Workstream WS6 (QR & Email)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Stack & Tooling

```powershell
uv pip install -r requirements-dev.txt --python .venv
.venv\Scripts\python -m pytest
npm.cmd run test
npm.cmd run lint
npm.cmd run build
```

New runtime pins: `qrcode==8.2`, `Pillow==13.0.0`, `resend==2.55.0`. No new frontend dependency and no Alembic revision. Local dev only: `frontend/vite.config.ts` gains `server.proxy['/static'] = 'http://127.0.0.1:8000'` so the `:5173` origin can serve `/static/qrcodes/{token}.png` without changing React components.

## 2. Architecture & File Structure

```text
backend/
├── app/
│   ├── api/
│   │   ├── public.py
│   │   └── events.py
│   ├── core/
│   │   ├── config.py
│   │   ├── email.py
│   │   └── qr.py
│   ├── gateways/
│   │   └── resend.py
│   ├── repositories/
│   │   ├── events.py
│   │   └── tickets.py
│   ├── services/
│   │   ├── events.py
│   │   ├── registration.py
│   │   └── ticket_delivery.py
│   └── main.py
├── .env.example
├── requirements.txt
└── tests/
    ├── conftest.py
    ├── test_settings.py
    ├── test_qr.py
    ├── test_static_qr.py
    ├── test_ticket_email.py
    ├── test_resend_gateway.py
    ├── test_ticket_delivery.py
    ├── test_email_fallback.py
    ├── test_public_api.py
    └── test_events_api.py
frontend/
└── vite.config.ts
README.md
```

`core/qr.py` and `core/email.py` hold pure rules and HTML composition; `build_ticket_email` receives PNG bytes rather than reading disk. `main.py` defines the small `QRStaticFiles` subclass so a missing upload directory is masked as `404`. `gateways/resend.py` alone imports the Resend SDK. `services/ticket_delivery.py` owns delivery flow and status persistence. `backend/app/api/public.py` only schedules the background task; `backend/app/api/events.py` stays HTTP-only. `send_ticket_email` remains until T5 retires it with its callers.

## 3. Database Schema

No schema change. Relevant existing columns:

```sql
CREATE TABLE registrations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    event_id INT NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    organization VARCHAR(255) NULL,
    contact_number VARCHAR(64) NOT NULL,
    qr_token VARCHAR(64) NOT NULL UNIQUE,
    email_status VARCHAR(16) NOT NULL DEFAULT 'pending',
    registered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    checked_in_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_registrations_event_email UNIQUE (event_id, email),
    CONSTRAINT ck_registrations_email_status_valid CHECK (
        email_status IN ('pending', 'sent', 'failed', 'skipped')
    )
);
```

`qr_token` remains the only QR payload (S8). `email_status` remains the only delivery state (D9). WS6 writes `sent`, `failed`, or `skipped` after the registration transaction has committed.

## 4. Core Logic

Settings addition:

```python
class Settings(BaseSettings):
    database_url: str
    cors_origins: Annotated[list[str], NoDecode]
    firebase_service_account_json: str | None = None
    organizer_allowlist: Annotated[list[str], NoDecode] = []
    resend_api_key: str | None = None
    resend_from: str | None = None
    app_base_url: str = "http://127.0.0.1:5173"
    upload_dir: str = "uploads/qrcodes"

    @field_validator("app_base_url")
    @classmethod
    def validate_app_base_url(cls, value: str) -> str:
        clean = value.strip().rstrip("/")
        if not ORIGIN_RE.fullmatch(clean):
            raise ValueError("APP_BASE_URL must be an http(s) origin")
        return clean
```

The default preserves all existing `Settings(_env_file=None, ...)` fixtures; custom `APP_BASE_URL` values are still validated. `backend/tests/conftest.py` takes `tmp_path` and passes both `app_base_url="http://127.0.0.1:5173"` and `upload_dir=str(tmp_path / "qrcodes")` so tests never write into the real `backend/uploads/qrcodes/`; `README.md` and `backend/.env.example` list the same WS6 variables.

QR rules:

```python
UUID4_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"
)

def is_uuid4_token(token: str) -> bool:
    return bool(UUID4_RE.fullmatch(token))

def qr_file_path(upload_dir: Path, token: str) -> Path:
    if not is_uuid4_token(token):
        raise DomainError("internal_error", "Internal server error")
    return upload_dir / f"{token}.png"

def ensure_qr_png(upload_dir: Path, token: str) -> Path:
    path = qr_file_path(upload_dir, token)
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        image = qrcode.make(token)
        image.save(path, format="PNG")
    return path
```

The canonical lowercase UUID4 regex prevents alternate casing, separators, path traversal, and PII-derived filenames. Existing files are reused so resend never duplicates artifacts.

Static mount (defined in `backend/app/main.py`):

```python
from pathlib import Path
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.staticfiles import StaticFiles


class QRStaticFiles(StaticFiles):
    async def check_config(self) -> None:
        if self.directory is None or not Path(self.directory).is_dir():
            raise StarletteHTTPException(status_code=404, detail="Resource not found")


# inside create_app(settings)
app.mount(
    "/static/qrcodes",
    QRStaticFiles(directory=settings.upload_dir, check_dir=False),
    name="qrcodes",
)
```

`check_dir=False` skips only the constructor's `os.stat`; `StaticFiles.__call__` still calls `check_config()` on every request. The override converts a missing directory into the standard `404 not_found` envelope instead of `RuntimeError` → `500`, and no directory is created at import time. `create_app(settings)` mounts `settings.upload_dir`, so tests only set `upload_dir=str(tmp_path / "qrcodes")` — no separate route-mount override. In local dev, `frontend/vite.config.ts` proxies `/static` to `http://127.0.0.1:8000` while links stay under `APP_BASE_URL=http://127.0.0.1:5173`.

Email payload and composition:

```python
from html import escape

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
```

`png_bytes` is supplied by the delivery service from `ensure_qr_png(...)`, so `core/email.py` stays pure and `test_ticket_email.py` needs no filesystem setup. `app_base_url` is normalized by the validator, so the static URL has no double slash. The `href` uses `html.escape(..., quote=True)` to prevent attribute breakout; text values use `html.escape(...)`. Timestamps are naive local `DATETIME` values formatted without timezone conversion (D10). The static URL contains only the UUID4 token, which is an M1 bearer capability (S8).

Gateway:

```python
class ResendEmailGateway:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def send(self, message: EmailMessage) -> None:
        import resend

        resend.api_key = self.settings.resend_api_key
        resend.Emails.send({
            "from": self.settings.resend_from or "onboarding@resend.dev",
            "to": message.to,
            "subject": message.subject,
            "html": message.html,
            "attachments": [{
                "filename": "qrcode.png",
                "content": message.attachment_base64,
                "content_id": "qrcode",
            }],
        })
```

Delivery orchestration:

```python
def is_placeholder_key(api_key: str | None) -> bool:
    cleaned = (api_key or "").strip()
    return not cleaned or cleaned.startswith("re_placeholder")

def deliver_ticket(
    db: Session,
    registration: Registration,
    event: Event,
    settings: Settings,
    gateway: ResendEmailGateway | None = None,
) -> EmailStatus:
    try:
        png_path = ensure_qr_png(Path(settings.upload_dir), registration.qr_token)
        if is_placeholder_key(settings.resend_api_key):
            logger.info(
                "ticket_email_skipped registration=%s event=%s url=/static/qrcodes/%s.png",
                registration.id,
                event.id,
                registration.qr_token,
            )
            status: EmailStatus = "skipped"
        else:
            active_gateway = gateway or ResendEmailGateway(settings)
            active_gateway.send(
                build_ticket_email(registration, event, settings, png_path.read_bytes())
            )
            status = "sent"
    except DomainError:
        raise
    except Exception as exc:
        logger.warning(
            "ticket_email_failed registration=%s event=%s type=%s",
            registration.id,
            event.id,
            type(exc).__name__,
        )
        status = "failed"
    tickets_repo.set_email_status(db, registration, status)
    db.commit()
    db.refresh(registration)
    return status
```

Logs contain IDs, a UUID URL, and exception type only — never API keys, service-account JSON, QR bytes, or full attendee PII. `DomainError` (such as an invalid/non-UUID4 `qr_token`) re-raises so synchronous organizer resend maps it to `500 internal_error`, while PNG I/O failures (`OSError`) and gateway exceptions take the `failed` path. Status persistence (`set_email_status` / `commit` / `refresh`) is intentionally outside this try so synchronous organizer resend can also return `500 internal_error` on a real DB failure; the background wrapper below contains `DomainError` and persistence errors after the `201` has already been sent.

Background task session ownership is injectable and must never rely on an unconditional global `SessionLocal()` call in tests:

```python
def deliver_by_registration_id(
    registration_id: int,
    settings: Settings | None = None,
    db_factory: Callable[[], Session] | None = None,
    db: Session | None = None,
    gateway: ResendEmailGateway | None = None,
) -> EmailStatus | None:
    active_settings = settings or get_settings()

    def run(active_db: Session) -> EmailStatus | None:
        registration = tickets_repo.get_registration(active_db, registration_id)
        if registration is None:
            raise DomainError("registration_not_found", "Registration not found")
        event = tickets_repo.get_event(active_db, registration.event_id)
        if event is None:
            raise DomainError("event_not_found", "Event not found")
        try:
            return deliver_ticket(active_db, registration, event, active_settings, gateway)
        except Exception as exc:
            logger.warning(
                "ticket_delivery_background_error registration=%s type=%s",
                registration_id,
                type(exc).__name__,
            )
            try:
                active_db.rollback()
                tickets_repo.set_email_status(active_db, registration, "failed")
                active_db.commit()
                active_db.refresh(registration)
                return "failed"
            except Exception:
                active_db.rollback()
                return None

    try:
        if db is not None:
            return run(db)
        active_factory = db_factory or SessionLocal
        with active_factory() as active_db:
            return run(active_db)
    except Exception as exc:
        logger.warning(
            "ticket_delivery_background_error registration=%s type=%s",
            registration_id,
            type(exc).__name__,
        )
        return None
```

The inner and outer `try/except` blocks form the post-`201` guard: once FastAPI has returned the receipt, no exception may escape into `BackgroundTasks`, only `type(exc).__name__` is logged (S4), and when a session + row are available the registration is best-effort marked `failed`. Synchronous organizer resend calls `deliver_ticket` directly and bypasses this wrapper so its `DomainError` and DB errors still map to HTTP envelopes.

Production `create_app` stores the default factory on `app.state`; tests override it with a factory bound to the in-memory SQLite test engine or pass the active `db_session` directly:

```python
def create_app(
    settings: Settings | None = None,
    session_factory: Callable[[], Session] | None = None,
) -> FastAPI:
    if settings is None:
        settings = get_settings()

    app = FastAPI(title="Seminar Registration API")
    app.state.settings = settings
    app.state.session_factory = session_factory or SessionLocal
```

WS5 registration route change:

```python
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
```

The response body is built before the task runs, so WS5's `201 email_status = pending` contract is unchanged. Organizer resend keeps `get_owned_event` + `get_event_registration` in `backend/app/services/events.py`, then delegates directly to `ticket_delivery.deliver_ticket(db, registration, event, settings)` and returns the new status synchronously with the request's active session; there is no separate `deliver_for_owner` function.

## 5. API Contracts

No new API route. Existing public response remains:

```json
{
  "id": 100,
  "full_name": "Jane Doe",
  "email": "jane@example.com",
  "event_title": "Research Seminar",
  "registered_at": "2026-11-27T09:00:00",
  "email_status": "pending"
}
```

Static asset response `GET /static/qrcodes/550e8400-e29b-41d4-a716-446655440000.png` → `200` with `Content-Type: image/png`. Missing asset → `404 not_found`.

Existing organizer resend response:

```json
{
  "registration_id": 100,
  "email_status": "sent"
}
```

`email_status` may be `sent`, `failed`, or `skipped`. Non-owner or unknown registration → `404 registration_not_found`.

## 6. Control Flow Sequence

```mermaid
sequenceDiagram
    participant Attendee as Anonymous Browser
    participant API as FastAPI /api/public
    participant RegSvc as RegistrationService
    participant Bg as FastAPI BackgroundTasks
    participant Deliver as TicketDeliveryService
    participant EventsSvc as EventsService
    participant QR as QRService
    participant Mail as ResendGateway
    participant DB as MySQL

    Attendee->>API: POST /api/public/events/{slug}/registrations
    API->>RegSvc: register_attendee(slug, payload)
    RegSvc->>DB: COMMIT registration(email_status=pending)
    RegSvc-->>API: RegistrationReceipt(pending)
    API->>Bg: schedule deliver_by_registration_id(id, settings, session_factory)
    API-->>Attendee: 201 pending

    Bg->>Deliver: deliver_by_registration_id(id, settings, session_factory)
    Deliver->>DB: SELECT registration + event
    Deliver->>QR: ensure_qr_png(upload_dir, qr_token)
    QR-->>Deliver: PNG path
    alt placeholder or missing key
        Deliver->>DB: SET email_status=skipped; COMMIT
    else configured key
        Deliver->>Mail: send(HTML + CID attachment + static URL)
        alt gateway success
            Mail-->>Deliver: success
            Deliver->>DB: SET email_status=sent; COMMIT
        else gateway failure
            Mail-->>Deliver: exception
            Deliver->>DB: SET email_status=failed; COMMIT
        end
    end

    participant Organizer as Organizer UI
    Organizer->>API: POST /api/events/{id}/registrations/{rid}/resend
    API->>EventsSvc: resend_ticket(db, event_id, rid, organizer_id, settings)
    EventsSvc->>EventsSvc: get_owned_event + get_event_registration
    EventsSvc->>Deliver: deliver_ticket(db, registration, event, settings)
    Deliver-->>EventsSvc: EmailStatus
    EventsSvc-->>API: (registration_id, EmailStatus)
    API-->>Organizer: 200 ResendOut
```

## 7. Failure Handling

HTTP statuses in this table describe the **synchronous organizer `/resend`** call. Public registration returns `201 pending` before `BackgroundTasks` run; post-response failures cannot change that status and are contained by `deliver_by_registration_id`.

| Scenario | Sync `/resend` result | Background result / state | Code / state | Message / log |
|---|---|---|---|---|
| Invalid/non-UUID4 token reaches QR service | 500 | `failed` where a session is available | `internal_error` | `Internal server error`; log type only in background |
| Missing static PNG or missing `UPLOAD_DIR` | 404 | n/a | `not_found` | `Resource not found` |
| Missing, blank, or placeholder `RESEND_API_KEY` | 200 | `skipped` | `skipped` | Console note with IDs/URL only |
| Resend SDK raises | 200 | `failed` | `failed` | Warning with exception type only |
| QR PNG I/O fails | 200 | `failed` | `failed` | Warning with exception type only |
| Resend send succeeds | 200 | `sent` | `sent` | No secret in logs |
| Email status update fails | 500 | No HTTP change; wrapper logs and stops | `internal_error` | `Internal server error`; registration row remains |
| Unexpected background exception | n/a | No re-raise after `201` | `failed` where possible | `ticket_delivery_background_error ... type=<name>` only |
| Background task uses global session in tests | n/a | Prevented | `internal_error` avoided | Injected `db_factory` or active `db`; no `unreachable.invalid` connection |
| Resend called for non-owned/unknown registration | 404 | n/a | `registration_not_found` | `Registration not found` |
| `APP_BASE_URL` invalid | startup error | n/a | `validation_error` | `APP_BASE_URL must be an http(s) origin` |

## 8. Migrations & Test Database Strategy

- No Alembic revision; `alembic upgrade head` remains the only schema authority (D7).
- Tests use `Settings(_env_file=None, ...)` with `upload_dir=str(tmp_path / "qrcodes")` in `conftest.py`; no real `uploads/qrcodes` is required and `create_app(settings)` mounts that path directly.
- Resend is replaced with a fake gateway in every automated test; no live network call.
- PNG checks assert magic bytes `89 50 4E 47 0D 0A 1A 0A` and idempotent reuse.
- `QRStaticFiles(..., check_dir=False)` prevents directory creation at import and returns `404 not_found` when the `tmp_path/"qrcodes"` subdirectory does not exist yet; tests need no separate route mount override.
- Background tasks execute deterministically under `TestClient`; response JSON is asserted as `pending`, then the DB row is asserted as `sent`/`failed`/`skipped`. `caplog.clear()` must precede the duplicate `409` request so QR URL logs from the first `201` do not fail the no-leak assertion.
- Test app fixtures inject `app.state.session_factory` bound to the SQLite test engine or pass `db_session` directly; `test_events_api.py` seeds canonical lowercase UUID4 tokens for resend. No background task may connect to `settings.database_url` (`unreachable.invalid:3306`), and unexpected post-`201` exceptions are logged by type only without escaping the wrapper.
