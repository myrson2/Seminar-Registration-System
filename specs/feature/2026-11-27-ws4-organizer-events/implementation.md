# WS4 Organizer Events — Implementation

**Feature folder:** `specs/feature/2026-11-27-ws4-organizer-events/`
**Milestone:** M1 — Workstream WS4 (Organizer Events)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Stack & Tooling

```powershell
# In backend/
.venv\Scripts\python -m pytest tests/test_events_api.py tests/test_events_service.py

# In frontend/
npm.cmd run test
npm.cmd run lint
npm.cmd run build
```

No new dependencies and no Alembic revision. Two already-documented env variables are consumed through `Settings` (constitution §8): `RESEND_API_KEY` and `RESEND_FROM`; `email.py` reads them via `get_settings()`, not raw `os.environ`. Owner prerequisite: README database bootstrap has been completed.

## 2. Architecture & File Structure

```text
backend/
├── app/
│   ├── api/
│   │   ├── errors.py              # + event_not_found, capacity_below_registration_count, etc.
│   │   └── events.py              # CRUD, open/close, registrations, resend
│   ├── core/
│   │   ├── config.py              # + resend_api_key, resend_from (optional)
│   │   ├── email.py               # send_ticket_email seam + console fallback
│   │   └── slug.py                # pure base62 generator
│   ├── repositories/
│   │   └── events.py              # owner-scoped SQL only
│   ├── services/
│   │   └── events.py              # rules, transactions, orchestration
│   ├── schemas/
│   │   └── event.py               # Pydantic boundary types
│   └── main.py                    # mount events router under /api
└── tests/
    ├── test_errors.py
    ├── test_event_schemas.py
    ├── test_slug.py
    ├── test_events_repository.py
    ├── test_events_service.py
    ├── test_events_api.py
    └── test_email_fallback.py

frontend/src/
├── api/
│   ├── events.ts
│   └── events.test.ts
├── routes/
│   ├── CreateEventPage.tsx
│   ├── CreateEventPage.test.tsx
│   ├── DashboardPage.tsx          # remove temporary 404 fallback
│   ├── dashboard.test.ts
│   ├── EventAttendeesPage.tsx
│   ├── EventAttendeesPage.test.tsx
│   └── routes.test.ts
└── App.tsx
```

## 3. Database Schema

No schema change. Consumes `001_initial_schema.py`:

```sql
CREATE TABLE events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    organizer_id INT NOT NULL,
    slug VARCHAR(16) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    location VARCHAR(255) NOT NULL,
    starts_at DATETIME NOT NULL,
    ends_at DATETIME NOT NULL,
    capacity INT NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'open',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_events_organizer FOREIGN KEY (organizer_id) REFERENCES organizers(id) ON DELETE RESTRICT,
    CONSTRAINT ck_events_capacity_positive CHECK (capacity > 0),
    CONSTRAINT ck_events_status_valid CHECK (status IN ('open', 'closed'))
);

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
    CONSTRAINT fk_registrations_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    CONSTRAINT uq_registrations_event_email UNIQUE (event_id, email),
    CONSTRAINT ck_registrations_email_status_valid CHECK (
        email_status IN ('pending', 'sent', 'failed', 'skipped')
    )
);
```

Relationships: `organizers.events` one-to-many; `events.registrations` one-to-many with cascade delete. All timestamps remain local naive `DATETIME` (D10).

## 4. Core Logic

```python
BASE62 = string.ascii_letters + string.digits

def generate_slug(rng: Random, length: int = 8) -> str:
    return "".join(rng.choice(BASE62) for _ in range(length))

def get_owned_event(db: Session, event_id: int, organizer_id: int) -> Event:
    event = db.scalar(
        select(Event).where(
            Event.id == event_id,
            Event.organizer_id == organizer_id,
        )
    )
    if event is None:
        raise DomainError("event_not_found", "Event not found")
    return event

def get_event_registration(
    db: Session, event_id: int, registration_id: int
) -> Registration:
    registration = db.scalar(
        select(Registration).where(
            Registration.id == registration_id,
            Registration.event_id == event_id,
        )
    )
    if registration is None:
        raise DomainError("registration_not_found", "Registration not found")
    return registration

registered_count = func.count(Registration.id).label("registered_count")

def list_events(db: Session, organizer_id: int) -> list[tuple[Event, int]]:
    return db.execute(
        select(Event, registered_count)
        .outerjoin(Registration, Registration.event_id == Event.id)
        .where(Event.organizer_id == organizer_id)
        .group_by(Event.id)
        .order_by(Event.starts_at.asc(), Event.id.asc())
    ).all()

def get_event(db: Session, event_id: int, organizer_id: int) -> tuple[Event, int]:
    row = db.execute(
        select(Event, registered_count)
        .outerjoin(Registration, Registration.event_id == Event.id)
        .where(Event.id == event_id, Event.organizer_id == organizer_id)
        .group_by(Event.id)
    ).one_or_none()
    if row is None:
        raise DomainError("event_not_found", "Event not found")
    return row

def validate_schedule(event: Event, patch: EventUpdate) -> None:
    starts_at = patch.starts_at if patch.starts_at is not None else event.starts_at
    ends_at = patch.ends_at if patch.ends_at is not None else event.ends_at
    if starts_at is None or ends_at is None or starts_at >= ends_at:
        raise DomainError("validation_error", "Request validation failed")

def set_capacity(db: Session, event: Event, capacity: int) -> None:
    count = db.scalar(
        select(func.count()).select_from(Registration).where(
            Registration.event_id == event.id
        )
    ) or 0
    if capacity < count:
        raise DomainError(
            "capacity_below_registration_count",
            "Capacity cannot be lowered below current registration count",
        )
    event.capacity = capacity
```

`registered_count` is derived via `LEFT OUTER JOIN` + `COUNT(registrations.id)`; there is no persisted column. `GET /api/events` sorts by `starts_at ASC, id ASC`. Partial `PATCH` merges the incoming bound with the persisted row before validation. Slug creation retries up to 10 generated values; exhaustion raises `slug_generation_failed` → `500`. Open/close assign a literal status and are idempotent.

## 5. API Contracts

```jsonc
// POST /api/events
// Headers: Authorization: Bearer <token>, Content-Type: application/json
// Request
{
  "title": "Research Seminar",
  "description": "Annual research seminar",
  "location": "Room 101",
  "starts_at": "2026-12-05T09:00:00",
  "ends_at": "2026-12-05T12:00:00",
  "capacity": 100
}
// Response 201
{
  "id": 10,
  "slug": "k7f2q9ab",
  "title": "Research Seminar",
  "description": "Annual research seminar",
  "location": "Room 101",
  "starts_at": "2026-12-05T09:00:00",
  "ends_at": "2026-12-05T12:00:00",
  "capacity": 100,
  "status": "open",
  "registered_count": 0,
  "created_at": "2026-11-27T09:00:00",
  "updated_at": "2026-11-27T09:00:00"
}

// GET /api/events -> 200
[
  {
    "id": 10,
    "slug": "k7f2q9ab",
    "title": "Research Seminar",
    "starts_at": "2026-12-05T09:00:00",
    "status": "open",
    "registered_count": 42,
    "capacity": 100
  }
]

// GET /api/events/10 -> 200 EventOut (same shape as create response)

// PATCH /api/events/10
// Request (partial)
{ "capacity": 60, "status": "closed" }
// Response 200 EventOut

// POST /api/events/10/open | /api/events/10/close -> 200 EventOut

// GET /api/events/10/registrations -> 200
[
  {
    "id": 100,
    "full_name": "Jane Doe",
    "email": "jane@example.com",
    "organization": "Example Corp",
    "contact_number": "123456789",
    "qr_token": "550e8400-e29b-41d4-a716-446655440000",
    "email_status": "sent",
    "registered_at": "2026-11-27T09:00:00",
    "checked_in_at": null
  }
]

// POST /api/events/10/registrations/100/resend -> 200
{ "registration_id": 100, "email_status": "skipped" }
```

All errors use `{ "code": "...", "message": "..." }`.

## 6. Control Flow Sequence

```mermaid
sequenceDiagram
    participant UI as Organizer Browser
    participant API as FastAPI /api/events
    participant Dep as get_current_organizer
    participant Svc as EventService
    participant Repo as EventRepository
    participant DB as MySQL (events, registrations)
    participant Mail as send_ticket_email seam

    UI->>API: POST /api/events (Bearer, EventCreate)
    API->>Dep: resolve organizer
    Dep-->>API: organizer
    API->>Svc: create_event(organizer.id, payload)
    Svc->>Svc: generate_slug + retry collision
    Svc->>Repo: insert owner-scoped event
    Repo->>DB: INSERT
    DB-->>Repo: row
    Repo-->>Svc: Event
    Svc-->>API: EventOut
    API-->>UI: 201

    UI->>API: GET /api/events/{id}/registrations
    API->>Dep: resolve organizer
    API->>Repo: get_owned_event(id, organizer.id)
    Repo->>DB: SELECT ... WHERE id=? AND organizer_id=?
    alt missing or not owned
        DB-->>Repo: no row
        Repo-->>API: event_not_found
        API-->>UI: 404 not found
    else owned
        Repo-->>Svc: Event
        Svc->>Repo: list registrations for event.id
        Repo-->>UI: AttendeeOut[]
    end

    UI->>API: POST .../resend
    API->>Svc: resend_ticket(organizer.id, event_id, rid)
    Svc->>Mail: send_ticket_email(registration, event)
    alt RESEND_API_KEY absent
        Mail-->>Svc: skipped (console log only)
    else send fails
        Mail-->>Svc: failed
    else sent
        Mail-->>Svc: sent
    end
    Svc->>DB: UPDATE registration.email_status
    Svc-->>API: ResendOut
    API-->>UI: 200
```

## 7. Failure Handling

| Scenario | Status | Code | Message |
|---|---|---|---|
| Missing/invalid token | 401 | `invalid_token` | `Invalid or missing authentication token` |
| Email not allowed | 403 | `organizer_not_allowed` | `Organizer email is not in the allowlist` |
| Missing or non-owned event | 404 | `event_not_found` | `Event not found` |
| Missing or non-owned registration | 404 | `registration_not_found` | `Registration not found` |
| `starts_at >= ends_at` (create or merged partial PATCH) | 422 | `validation_error` | `Request validation failed` |
| `capacity <= 0` | 422 | `validation_error` | `Request validation failed` |
| Timezone-aware datetime supplied | 422 | `validation_error` | `Request validation failed` |
| Capacity below current registrations | 409 | `capacity_below_registration_count` | `Capacity cannot be lowered below current registration count` |
| Slug collision retry exhausted | 500 | `slug_generation_failed` | `Unable to generate a unique event slug` |
| Resend without API key | 200 | — | `email_status = skipped`, console log only |
| Resend send failure | 200 | — | `email_status = failed`, no stack trace |

## 8. Migrations & Test Database Strategy

- No Alembic revision; `alembic upgrade head` remains the only schema authority (D7).
- Tests use the existing guarded fixtures: real `seminar_registration_test` when configured, or in-memory SQLite with FK/check enforcement for pure unit tests.
- Each event API test creates its own organizer/event rows through fixtures and cleans tables between tests.
- Slug RNG and `send_ticket_email` are injected; no live Google, MySQL metadata mutation outside the test DB, or Resend calls.
