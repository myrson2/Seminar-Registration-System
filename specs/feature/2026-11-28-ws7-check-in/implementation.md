# WS7 Check-in — Implementation

**Feature folder:** `specs/feature/2026-11-28-ws7-check-in/`
**Milestone:** M1 — Workstream WS7 (Check-in)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Stack & Tooling

```powershell
.venv\Scripts\python -m pytest
npm.cmd --prefix frontend run test
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
```

No new dependency, no Alembic revision, no `.env` change. Existing pinned SQLAlchemy, Pydantic, FastAPI, React Router, and Vitest tooling is reused.

## 2. Architecture & File Structure

```text
backend/
├── app/
│   ├── api/
│   │   ├── errors.py
│   │   └── events.py
│   ├── core/qr.py
│   ├── repositories/
│   │   ├── check_in.py
│   │   └── events.py
│   ├── schemas/
│   │   ├── check_in.py
│   │   └── event.py
│   ├── services/
│   │   ├── check_in.py
│   │   └── events.py
│   └── main.py
└── tests/
    ├── test_check_in_api.py
    ├── test_check_in_repository.py
    ├── test_check_in_schemas.py
    ├── test_check_in_service.py
    └── test_errors.py
frontend/
└── src/
    ├── api/
    │   ├── events.ts
    │   └── events.test.ts
    ├── App.tsx
    ├── index.css
    └── routes/
        ├── CheckInPage.tsx
        ├── CheckInPage.test.tsx
        ├── DashboardPage.tsx
        ├── dashboard.test.ts
        ├── routes.test.ts
        └── index.ts
README.md
```

Routers own auth, schema, and status; the service owns the result matrix; the repository owns SQL and the D6 claim. The frontend keeps HTTP in `api/events.ts` and uses an injected action function for Node-environment tests.

## 3. Database Schema

No schema change. Relevant existing table:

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

The indexed unique `qr_token` supports token lookup. `checked_in_at NULL → datetime` is the only transition. No QR token is returned by check-in.

## 4. Core Logic

Schemas:

```python
class CheckInRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    token: str

    @field_validator("token")
    @classmethod
    def validate_token(cls, value: str) -> str:
        if not is_uuid4_token(value):
            raise ValueError("token must be a canonical lowercase UUID4")
        return value


class CheckInAttendee(BaseModel):
    full_name: str
    email: str
    checked_in_at: datetime


class CheckInResult(BaseModel):
    result: Literal["checked_in", "already_checked_in"]
    checked_in_at: datetime
    attendee: CheckInAttendee
```

Repository claim:

```python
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
```

Service:

```python
def check_in_attendee(
    db: Session,
    event_id: int,
    organizer_id: int,
    token: str,
    now: datetime | None = None,
) -> CheckInResult:
    if now is not None and now.tzinfo is not None:
        raise ValueError("now must be a naive local datetime")

    get_owned_event(db, event_id, organizer_id)
    registration = get_registration_by_token(db, token)

    if registration is None:
        raise DomainError("not_found", "QR token not found")
    if registration.event_id != event_id:
        raise DomainError("wrong_event", "QR token belongs to another event")

    # Capture scalar fields before claim_check_in commit/rollback expires ORM instance
    reg_id = registration.id
    full_name = registration.full_name
    email = registration.email
    existing_checked_in_at = registration.checked_in_at

    if existing_checked_in_at is not None:
        return build_result("already_checked_in", existing_checked_in_at, full_name, email)

    effective_now = (now if now is not None else datetime.now()).replace(microsecond=0)
    claimed, stored_at = claim_check_in(db, reg_id, effective_now)
    result_name: Literal["checked_in", "already_checked_in"] = (
        "checked_in" if claimed else "already_checked_in"
    )
    return build_result(result_name, stored_at, full_name, email)
```

`build_result` accepts extracted `full_name`, `email`, and `checked_in_at` to construct `CheckInAttendee`; it never copies or exposes `qr_token` and avoids post-commit lazy-load queries. Check-in succeeds regardless of `event.status` (`open` or `closed`). No `Session.begin()` call: SQLAlchemy autobegin is preserved, matching the WS5 discipline.

Route addition in `backend/app/api/events.py`:

```python
@router.post("/{event_id}/check-in", response_model=CheckInResult)
def check_in_for_event(
    event_id: int,
    payload: CheckInRequest,
    db: Session = Depends(get_db),
    organizer: Organizer = Depends(get_current_organizer),
) -> CheckInResult:
    return check_in_service.check_in_attendee(
        db, event_id, organizer.id, payload.token
    )
```

Error map additions:

```python
STATUS_BY_CODE["not_found"] = 404
STATUS_BY_CODE["wrong_event"] = 409
```

Frontend seams and error copy in `frontend/src/routes/CheckInPage.tsx`:

```typescript
export interface LoadCheckInEventOptions {
  token: string | null;
  eventId: number;
  getEventFn?: (token: string, eventId: number) => Promise<EventDetail>;
  setEvent: (ev: EventDetail | null) => void;
  setError: (err: string | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => Promise<void>;
  navigate: (to: string, options?: { replace?: boolean }) => void;
}

export interface HandleCheckInActionOptions {
  token: string | null;
  eventId: number;
  qrToken: string;
  checkInFn?: (token: string, eventId: number, qrToken: string) => Promise<CheckInResult>;
  setResultState: (result: CheckInResult | null) => void;
  setErrorState: (err: string | null) => void;
  clearInputState?: () => void;
}

export const CHECK_IN_ERROR_MESSAGES: Record<string, string> = {
  wrong_event: "This ticket belongs to a different event",
  not_found: "Ticket not found",
  validation_error: "Invalid QR token",
  event_not_found: "Event not found",
  invalid_token: "Authentication required. Please sign in again.",
};
```

## 5. API Contracts

Request:

```jsonc
POST /api/events/12/check-in
Authorization: Bearer <firebase-id-token>
Content-Type: application/json

{
  "token": "3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b"
}
```

First scan response:

```jsonc
200 OK
{
  "result": "checked_in",
  "checked_in_at": "2026-11-28T10:20:00",
  "attendee": {
    "full_name": "Jane Doe",
    "email": "jane@example.com",
    "checked_in_at": "2026-11-28T10:20:00"
  }
}
```

Repeat scan uses the same shape with `"result": "already_checked_in"` and the original timestamp.

Error responses:

```jsonc
401 { "code": "invalid_token", "message": "Invalid or missing authentication token" }
404 { "code": "event_not_found", "message": "Event not found" }
404 { "code": "not_found", "message": "QR token not found" }
409 { "code": "wrong_event", "message": "QR token belongs to another event" }
422 { "code": "validation_error", "message": "Request validation failed", "details": [...] }
```

## 6. Control Flow Sequence

```mermaid
sequenceDiagram
    participant UI as Organizer CheckInPage
    participant API as FastAPI /api/events
    participant Auth as get_current_organizer
    participant Svc as CheckInService
    participant Repo as CheckInRepository
    participant DB as MySQL

    Note over UI,API: Page Mount (Header Load)
    UI->>API: GET /api/events/{id}
    API->>Auth: verify Firebase ID token + allowlist
    Auth-->>API: Organizer
    API->>Repo: get_event_with_count(db, id, organizer.id)
    alt event not owned / missing
        Repo-->>API: 404 event_not_found
        API-->>UI: 404 event_not_found (render "Event not found")
    else event owned
        Repo-->>API: EventOut
        API-->>UI: 200 EventDetail (render title header)
    end

    Note over UI,API: Token Submission
    UI->>API: POST /events/{id}/check-in {token}
    API->>Auth: verify Firebase ID token + allowlist
    Auth-->>API: Organizer
    API->>Svc: check_in_attendee(db, id, organizer.id, token, now=None)
    Svc->>Repo: get_owned_event(db, id, organizer.id)
    Repo-->>Svc: Event or 404 event_not_found
    Svc->>Repo: get_registration_by_token(db, token)
    Repo-->>Svc: Registration or 404 not_found
    alt registration.event_id != event_id
        Svc-->>API: 409 wrong_event
    else already checked in
        Svc-->>API: 200 already_checked_in with stored timestamp
    else first claim
        Svc->>Repo: claim_check_in(db, registration.id, now)
        Repo->>DB: UPDATE ... WHERE checked_in_at IS NULL
        alt rowcount = 1
            Repo-->>Svc: (True, now)
            Svc-->>API: 200 checked_in
        else rowcount = 0
            Repo->>DB: SELECT stored checked_in_at
            Repo-->>Svc: (False, stored)
            Svc-->>API: 200 already_checked_in
        end
    end
    API-->>UI: CheckInResult (input cleared, badge rendered)
```

## 7. Failure Handling

| Scenario | Status | Code | Message / behavior |
|---|---:|---|---|
| Missing/invalid Firebase token | 401 | `invalid_token` | Existing auth dependency; no DB lookup |
| Organizer not allowlisted | 403 | `organizer_not_allowed` | Existing auth dependency |
| Event unknown or not owned on mount | 404 | `event_not_found` | Renders "Event not found" banner on page load |
| Event unknown or not owned on check-in | 404 | `event_not_found` | Checked before token lookup |
| Malformed/blank/uppercase token | 422 | `validation_error` | Pydantic field validator |
| Unknown canonical UUID4 | 404 | `not_found` | `QR token not found` |
| Token belongs to another event | 409 | `wrong_event` | Neither row is modified |
| Repeat scan | 200 | `already_checked_in` | Original timestamp returned |
| Claim loses races | 200 | `already_checked_in` | Row-count-zero reads winner timestamp |
| DB failure during claim | 500 | `internal_error` | Rollback; generic envelope only |
| Unexpected schema/log leak | Prevented | — | No `qr_token`, secrets, or full PII in response/logs |

## 8. Migrations & Test Database Strategy

- No Alembic revision; head remains `001`. `D7` is enforced by asserting no new migration file.
- SQLite fixtures prove the conditional update and idempotence; an optional MySQL-only concurrency test mirrors WS5’s `TEST_DATABASE_URL` guard.
- Tests pass fixed `now = datetime(2026, 11, 28, 10, 20)` through the service; production uses naive `datetime.now()`.
- Frontend tests use `renderToString` plus the pure `handleCheckInAction` seam because Vitest runs in Node.
- No live Firebase call: API tests override `get_current_organizer`. No live network call: frontend tests stub `fetch`.
