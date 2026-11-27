# WS5 Public Registration — Implementation

**Feature folder:** `specs/feature/2026-11-27-ws5-public-registration/`
**Milestone:** M1 — Workstream WS5 (Public Registration)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Stack & Tooling

```powershell
.venv\Scripts\python -m pytest tests/test_public_api.py tests/test_registration_service.py
npm.cmd run test
npm.cmd run lint
npm.cmd run build
```

No new dependencies, no new env variables, and no Alembic revision. `uuid.uuid4` is stdlib. Owner prerequisite: WS4 event slugs exist and README database bootstrap is complete.

## 2. Architecture & File Structure

```text
backend/
├── app/
│   ├── api/
│   │   ├── errors.py
│   │   └── public.py
│   ├── core/
│   │   └── validation.py
│   ├── repositories/
│   │   └── public.py
│   ├── services/
│   │   └── registration.py
│   ├── schemas/
│   │   └── registration.py
│   └── main.py
└── tests/
    ├── test_errors.py
    ├── test_validation.py
    ├── test_public_repository.py
    ├── test_registration_service.py
    └── test_public_api.py

frontend/src/
├── api/
│   ├── public.ts
│   └── public.test.ts
├── components/
│   ├── PublicShell.tsx
│   └── PublicShell.test.tsx
└── routes/
    ├── PublicEventPage.tsx
    ├── PublicEventPage.test.tsx
    ├── routes.test.ts
    ├── index.ts
    └── App.tsx
```

`backend/app/api/errors.py` gains the four status mappings. `backend/app/api/public.py` contains only route declarations, Pydantic schemas, and service calls. `backend/app/repositories/public.py` contains all SQLAlchemy statements. `backend/app/services/registration.py` contains no SQL or FastAPI objects. On the frontend, `PublicShell` is independent of `AppShell`, `useAuth`, and organizer navigation.

## 3. Database Schema

No schema change. Consumes WS2 tables unchanged:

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
    CONSTRAINT uq_registrations_event_email UNIQUE (event_id, email),
    CONSTRAINT ck_registrations_email_status_valid CHECK (
        email_status IN ('pending', 'sent', 'failed', 'skipped')
    )
);
```

`qr_token` stores a 36-character UUID4 string (S8). WS5 never returns it. `email_status` starts at `pending` (D9); WS6 will move it to `sent | failed | skipped`.

## 4. Core Logic

```python
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

class RegistrationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    full_name: str = Field(min_length=1, max_length=255)
    email: str = Field(min_length=1, max_length=255)
    organization: str | None = Field(default=None, max_length=255)
    contact_number: str = Field(min_length=1, max_length=64)

    @model_validator(mode="before")
    @classmethod
    def normalize_public_input(cls, value: Any) -> Any:
        if not isinstance(value, dict):
            return value
        clean = dict(value)
        for name in ("full_name", "email", "contact_number"):
            if isinstance(clean.get(name), str):
                clean[name] = clean[name].strip()
        if isinstance(clean.get("email"), str):
            clean["email"] = clean["email"].lower()
        if isinstance(clean.get("organization"), str):
            clean["organization"] = clean["organization"].strip() or None
        return clean

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        if not EMAIL_RE.fullmatch(value):
            raise ValueError("Request validation failed")
        return value

def normalize_event_slug(value: str) -> str:
    raw = value.strip()
    if not raw:
        raise DomainError("validation_error", "Request validation failed")
    return raw
```

Pydantic pre-validation converts whitespace-only required fields into `422 RequestValidationError`; the service never re-instantiates the payload and therefore never leaks raw `pydantic.ValidationError`.

Repository layer:

```python
PUBLIC_EVENT_COLUMNS = (
    Event.slug,
    Event.title,
    Event.description,
    Event.location,
    Event.starts_at,
    Event.ends_at,
    Event.capacity,
    Event.status,
)

def get_public_event_with_count(db: Session, raw_slug: str) -> Row | None:
    count = func.count(Registration.id).label("registered_count")
    stmt = (
        select(*PUBLIC_EVENT_COLUMNS, count)
        .outerjoin(Registration, Registration.event_id == Event.id)
        .where(Event.slug == raw_slug)
        .group_by(Event.id)
    )
    row = db.execute(stmt).one_or_none()
    if row is None or row[0] != raw_slug:
        return None
    return row

def lock_event_for_registration(db: Session, raw_slug: str) -> Event | None:
    stmt = select(Event).where(Event.slug == raw_slug).with_for_update()
    event = db.scalar(stmt)
    if event is None or event.slug != raw_slug:
        return None
    return event

def get_registration_count(db: Session, event_id: int) -> int:
    stmt = select(func.count(Registration.id)).where(Registration.event_id == event_id)
    return int(db.scalar(stmt) or 0)

def find_registration_id_by_email(
    db: Session, event_id: int, email: str
) -> int | None:
    stmt = select(Registration.id).where(
        Registration.event_id == event_id,
        Registration.email == email,
    )
    return db.scalar(stmt)

def add_registration(
    db: Session,
    event_id: int,
    payload: RegistrationCreate,
    qr_token: str,
) -> Registration:
    registration = Registration(
        event_id=event_id,
        full_name=payload.full_name,
        email=payload.email,
        organization=payload.organization,
        contact_number=payload.contact_number,
        qr_token=qr_token,
        email_status="pending",
    )
    db.add(registration)
    db.flush()
    return registration
```

Exact Python equality after the indexed lookup is mandatory: MySQL `utf8mb4_0900_ai_ci` would otherwise match `K7f2q9ab` to `k7f2q9ab`, while SQLite tests are case-sensitive. The duplicate lookup selects only `Registration.id`, so no QR value is loaded.

Service layer:

```python
def register_attendee(
    db: Session, slug: str, payload: RegistrationCreate
) -> RegistrationReceipt:
    raw_slug = normalize_event_slug(slug)
    try:
        event = public_repo.lock_event_for_registration(db, raw_slug)
        if event is None:
            raise DomainError("event_not_found", "Event not found")
        if public_repo.find_registration_id_by_email(db, event.id, payload.email) is not None:
            raise DomainError("already_registered", "Email is already registered for this event")
        if event.status != "open":
            raise DomainError("event_closed", "Event is closed")
        if public_repo.get_registration_count(db, event.id) >= event.capacity:
            raise DomainError("event_full", "Event has reached maximum capacity")

        event_title = event.title
        try:
            with db.begin_nested():
                registration = public_repo.add_registration(
                    db, event.id, payload, str(uuid.uuid4())
                )
        except IntegrityError as exc:
            if public_repo.find_registration_id_by_email(db, event.id, payload.email) is not None:
                raise DomainError(
                    "already_registered",
                    "Email is already registered for this event",
                ) from exc
            raise DomainError("internal_error", "Internal server error") from exc

        db.commit()
        db.refresh(registration)
        return RegistrationReceipt(
            id=registration.id,
            full_name=registration.full_name,
            email=registration.email,
            event_title=event_title,
            registered_at=registration.registered_at,
            email_status=registration.email_status,
        )
    except Exception:
        db.rollback()
        raise
```

`Session.begin()` is forbidden here: both `backend/app/db/session.py` and `backend/tests/support/db_fixtures.py` create autobegun sessions, so `with db.begin():` raises `InvalidRequestError` as soon as a test fixture has seeded data. The savepoint keeps the outer transaction usable after `IntegrityError`; `commit` followed by `refresh` avoids expired attribute access, and `event_title` comes from the locked event rather than a nonexistent registration column.

## 5. API Contracts

`GET /api/public/events/k7f2q9ab` → `200` with no `Authorization` header:

```json
{
  "slug": "k7f2q9ab",
  "title": "Research Seminar",
  "description": "Annual research seminar",
  "location": "Room 101",
  "starts_at": "2026-12-05T09:00:00",
  "ends_at": "2026-12-05T12:00:00",
  "capacity": 100,
  "status": "open",
  "registered_count": 42
}
```

`POST /api/public/events/k7f2q9ab/registrations` request with no `Authorization` header:

```json
{
  "full_name": "  Jane Doe  ",
  "email": "  Jane@Example.com  ",
  "organization": "  Example Corp  ",
  "contact_number": "  123456789  "
}
```

Response `201` with no `qr_token`:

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

Response `404`:

```json
{ "code": "event_not_found", "message": "Event not found" }
```

Response `409` duplicate:

```json
{ "code": "already_registered", "message": "Email is already registered for this event" }
```

Response `409` closed:

```json
{ "code": "event_closed", "message": "Event is closed" }
```

Response `409` full:

```json
{ "code": "event_full", "message": "Event has reached maximum capacity" }
```

Response `422`:

```json
{ "code": "validation_error", "message": "Request validation failed" }
```

Response `500`:

```json
{ "code": "internal_error", "message": "Internal server error" }
```

## 6. Control Flow Sequence

```mermaid
sequenceDiagram
    participant Attendee as Anonymous Browser
    participant Page as PublicEventPage
    participant API as FastAPI /api/public
    participant Svc as RegistrationService
    participant Repo as PublicRepository
    participant DB as MySQL (events, registrations)

    Attendee->>Page: Open /e/k7f2q9ab
    Page->>API: GET /api/public/events/k7f2q9ab
    API->>Svc: get_public_event(slug)
    Svc->>Repo: get_public_event_with_count(raw_slug)
    Repo->>DB: SELECT public columns + COUNT(registrations.id)
    DB-->>Repo: row or None
    Repo-->>Svc: row or event_not_found
    Svc-->>API: PublicEventOut
    API-->>Page: 200
    Page-->>Attendee: Event details + form in PublicShell

    Attendee->>Page: Submit form
    Page->>API: POST .../registrations (no Bearer)
    API->>Svc: register_attendee(slug, payload)
    Svc->>Svc: normalize slug; payload already normalized by Pydantic
    Svc->>Repo: lock_event_for_registration(raw_slug)
    Repo->>DB: SELECT event FOR UPDATE
    alt missing event or case mismatch
        Svc-->>API: event_not_found (404)
    else duplicate email
        Svc->>Repo: find_registration_id_by_email(event_id, email)
        Svc-->>API: already_registered (409, no QR)
    else closed
        Svc-->>API: event_closed (409)
    else full
        Svc->>Repo: get_registration_count(event_id)
        Svc-->>API: event_full (409)
    else accepted
        Svc->>Repo: add_registration(event_id, payload, uuid4)
        Repo->>DB: INSERT inside savepoint
        Svc->>DB: COMMIT
        Svc->>DB: REFRESH registration
        Svc-->>API: RegistrationReceipt
        API-->>Page: 201
        Page-->>Attendee: Confirmation in PublicShell (no QR)
    end
```

## 7. Failure Handling

| Scenario | Status | Code | Message |
|---|---|---|---|
| Missing/unknown slug | 404 | `event_not_found` | `Event not found` |
| Mixed-case slug that matches only under MySQL CI collation | 404 | `event_not_found` | `Event not found` |
| Whitespace-only required field, malformed email, over-length field, or extra field | 422 | `validation_error` | `Request validation failed` |
| Email already registered for event | 409 | `already_registered` | `Email is already registered for this event` |
| Event status is `closed` | 409 | `event_closed` | `Event is closed` |
| Registration count >= capacity | 409 | `event_full` | `Event has reached maximum capacity` |
| Unique race on `(event_id, email)` | 409 | `already_registered` | `Email is already registered for this event` |
| UUID4 collision on `qr_token` | 500 | `internal_error` | `Internal server error` |
| Email delivery | — | — | Deferred to WS6; WS5 stores `pending` |

## 8. Migrations & Test Database Strategy

- No Alembic revision; `alembic upgrade head` remains the only schema authority (D7).
- Pure validation tests run without DB; repository/service tests use existing guarded fixtures and clean `registrations` between cases.
- Service tests use the same autobegin session shape as production and API fixtures; they never call `Session.begin()` and assert the service commits and refreshes.
- `uuid.uuid4` is patched in tests to a fixed fixture token; no real email or Google call is made.
- Repository tests compile `lock_event_for_registration` with the MySQL dialect and assert `FOR UPDATE` is present in the generated SQL.
- Default in-memory SQLite uses `StaticPool` and shares one connection, so it ignores row locks. Runtime contention is exercised only when `TEST_DATABASE_URL` points to a guarded MySQL test database; otherwise SQLite tests verify ordered checks and final-capacity outcomes serially.
