# WS4 Organizer Events — Validation

**Feature folder:** `specs/feature/2026-11-27-ws4-organizer-events/`
**Milestone:** M1 — Workstream WS4 (Organizer Events)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 0. Seams Under Test

| Seam | Catches | Misses |
|---|---|---|
| `generate_slug(rng)` | Length, alphabet, determinism | Concurrent DB uniqueness (covered by service retry test) |
| `EventCreate` / `EventUpdate` | Naive datetime, capacity, time-order validation | Real locale formatting |
| `get_owned_event` | Owner filtering in SQL before hydration | Network-level authorization bypass |
| `EventService.set_capacity` | D8 capacity rule and count query | Concurrent registration race (WS5) |
| Events API with mocked verifier | Status codes, masked 404, JSON shape | Google cryptographic key rotation |
| `send_ticket_email` seam | S11 fallback and status persistence | Real Resend delivery (WS6) |
| Frontend wrappers/pages | Bearer injection, payloads, redirects, error display | Browser OAuth consent cancellation |

## 1. Automated Test Matrix

| Test file | Coverage target | Key cases & invariants |
|---|---|---|
| `backend/tests/test_errors.py` | FR-1 | New status mappings: 422 `validation_error`, 404, 409, 500 |
| `backend/tests/test_event_schemas.py` | FR-2 | `capacity > 0`, naive datetimes, `starts_at < ends_at` |
| `backend/tests/test_slug.py` | FR-3 | Length 8, base62 alphabet, seeded determinism |
| `backend/tests/test_events_repository.py` | FR-4 | Owner filters in SQL; other organizer never hydrated |
| `backend/tests/test_events_service.py` | FR-5 | Create/list/get/update, slug retry, capacity rule, merged partial schedule validation |
| `backend/tests/test_events_api.py` | FR-6, FR-7 | 201/200, masked 404 for event and registration, open/close idempotency, attendees, resend |
| `backend/tests/test_email_fallback.py` | FR-7 | Empty `Settings` → console log + `skipped`; failure → `failed`; no rollback |
| `frontend/src/api/events.test.ts` | FR-8 | Bearer injection, typed payloads, error propagation |
| `frontend/src/routes/CreateEventPage.test.tsx` | FR-8 | Validation, submit payload, success redirect, API error |
| `frontend/src/routes/dashboard.test.ts` | FR-9 | No 404 fallback, own rows, Open/Close calls, Attendees link |
| `frontend/src/routes/EventAttendeesPage.test.tsx` | FR-10 | Attendee rows, resend updates `email_status` |
| `frontend/src/routes/routes.test.ts` | FR-8, FR-10 | `/events/new` and `/events/:eventId/attendees` mounted and protected |

`frontend/vite.config.ts` uses `environment: 'node'`. T9/T10 follow the existing `renderToString` + `MemoryRouter`/`AuthContext.Provider` + exported async helper pattern from `hero.test.ts`; do not add `jsdom` or `@testing-library/react` devDependencies.

## 2. Reference Fixtures

```python
FIXED_NOW = "2026-11-27T09:00:00"

ORGANIZER_A = {"id": 1, "email": "organizer-a@example.com"}
ORGANIZER_B = {"id": 2, "email": "organizer-b@example.com"}

EVENT_A1 = {
    "id": 10,
    "organizer_id": 1,
    "slug": "k7f2q9ab",
    "title": "Research Seminar",
    "description": "Annual research seminar",
    "location": "Room 101",
    "starts_at": "2026-12-05T09:00:00",
    "ends_at": "2026-12-05T12:00:00",
    "capacity": 100,
    "status": "open",
    "registered_count": 42,
}

EVENT_B1 = {
    "id": 20,
    "organizer_id": 2,
    "slug": "m9x4p1cd",
    "title": "Private Workshop",
    "status": "open",
}

REGISTRATION_R1 = {
    "id": 100,
    "event_id": 10,
    "full_name": "Jane Doe",
    "email": "jane@example.com",
    "organization": "Example Corp",
    "contact_number": "123456789",
    "qr_token": "550e8400-e29b-41d4-a716-446655440000",
    "email_status": "sent",
    "checked_in_at": None,
}

SLUG_RNG_SEQUENCE = ["k7f2q9ab", "m9x4p1cd"]
```

`EVENT_B1` must never appear in any Organizer A response. The second slug in `SLUG_RNG_SEQUENCE` is used after a simulated collision.

## 3. Mandatory Constitution Compliance Matrix

| Rule ID | Invariant | Enforcement | Verification |
|---|---|---|---|
| Axiom 1 | MySQL is the single source of truth | Events/registrations persisted in MySQL; no client-side state authority | `test_events_api.py`, manual DB check |
| Axiom 2 | Verify server-side | Every endpoint uses `get_current_organizer`; ownership checked server-side | `test_events_api.py` |
| Axiom 3 | Relational integrity enforced by schema | Existing FKs, uniques, and CHECK constraints reused; no schema bypass | `test_models.py`, `alembic upgrade head` |
| Axiom 4 | Critical actions idempotent | Open/close idempotent; slug unique with retry; resend updates one status row | `test_events_api.py`, `test_events_service.py` |
| Axiom 5 | Demo-scale simplicity | No queues/caches/services; direct service+repository calls | Code review |
| Axiom 6 | Least privilege | Organizers see/modify only own events | `test_events_repository.py`, `test_events_api.py` |
| Axiom 7 | Deployability by configuration | No new hardcoded origin, email key, or path; existing env-only config unchanged | Code review |
| Axiom 8 | Tests are part of done | Full test matrix with red→green tasks | All automated suites |
| S1 | Firebase Auth only; organizers only | `get_current_organizer` dependency on every protected endpoint | `test_events_api.py` |
| S2 | Shared auth dependency | No endpoint re-implements token verification | Code review |
| S3 | Identity from token claims only | Organizer ID never read from request body/query | `test_events_api.py` |
| S4 | No tokens/secrets stored | Email seam receives no token; no secret logging | Code review, `test_email_fallback.py` |
| S5 | Non-owned resources masked as 404 | `get_owned_event` filters in SQL; one message for missing/non-owned | `test_events_api.py` |
| S9 | Restricted CORS | Existing `CORS_ORIGINS` middleware reused; PATCH/POST already allowed | `test_cors.py` |
| S10 | Organizer allowlist | Inherited from WS3; no endpoint bypasses dependency | `test_events_api.py` |
| S11 | Resend fallback and `email_status` | `send_ticket_email` seam; no key → `skipped`; failure → `failed`; no rollback | `test_email_fallback.py` |
| S12 | Public input normalized | WS4 consumes normalized stored emails/contact strings; no new identity input | `test_events_api.py`, code review |
| D1 | MySQL 8 InnoDB utf8mb4 | Existing schema and test DB config reused | Migration test |
| D2 | Foreign keys and cascades | `events.organizer_id` RESTRICT; `registrations.event_id` CASCADE | `test_models.py` |
| D3 | Unique constraints | `slug`, `qr_token`, `(event_id, email)` reused; slug retry | `test_slug.py`, `test_events_service.py` |
| D4 | `capacity > 0` | Schema CHECK and Pydantic validator | `test_event_schemas.py`, `test_models.py` |
| D7 | Alembic only | No migration added; no `create_all` | Code review |
| D8 | Capacity floor | `set_capacity` counts registrations then rejects lower values | `test_events_service.py` |
| D9 | `email_status` enum | Resend writes only `pending|sent|failed|skipped` | `test_events_api.py` |
| D10 | Naive local datetime | Schemas reject aware datetimes; no timezone conversion | `test_event_schemas.py` |
| D11 | 8-char base62 slug | Pure generator + collision retry | `test_slug.py`, `test_events_service.py` |
| §5 | Error shape and statuses | 201/200/404/409/422/500 with `{code,message}` | `test_events_api.py`, `test_errors.py` |

Not applicable to this feature: S6, S7, S8 (registration/check-in/QR generation belong to WS5–WS7; WS4 only displays the stored token), D5, D6.

## 4. Manual QA & Exploratory Runbook

1. Start backend and frontend per README; confirm `alembic upgrade head` is current.
2. Sign in with an allowed organizer account; open `/events` → empty state appears with `Create Event`.
3. Create "Research Seminar" with capacity 100 → `201`; dashboard shows slug `k7f2q9ab`, `open`, `0/100`, and share link `/e/k7f2q9ab`.
4. Open `/docs` and exercise `GET /api/events` with the Bearer token → only that organizer's event appears.
5. Call `PATCH /api/events/10` with `{"capacity": 0}` → `422 validation_error`.
6. Seed 42 registrations for event 10, then attempt capacity 41 → `409 capacity_below_registration_count`.
7. Click Close then Open twice → each returns `200`; status toggles and no duplicate rows appear.
8. Open `/events/10/attendees` → only Jane Doe's row appears.
9. Click Resend with no `RESEND_API_KEY` → row shows `skipped`; backend console contains a single fallback log with no token or secret.
10. Sign in as organizer B and request `/api/events/10` → `404 event_not_found`, identical to a random missing ID.
