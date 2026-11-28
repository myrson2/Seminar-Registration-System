# WS5 Public Registration — Validation

**Feature folder:** `specs/feature/2026-11-27-ws5-public-registration/`
**Milestone:** M1 — Workstream WS5 (Public Registration)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 0. Seams Under Test

| Seam | Catches | Misses |
|---|---|---|
| `RegistrationCreate` Pydantic validators | Pre-normalization, bounds, `extra="forbid"`, simple email regex | Real mailbox delivery |
| `normalize_event_slug` | Blank slug rejection; case preserved | HTTP path decoding |
| `get_public_event_with_count` | Public field projection, exact-case slug, missing slug | Organizer UI rendering |
| `lock_event_for_registration` | MySQL `FOR UPDATE` SQL and exact-case event resolution | Real OS-thread contention on SQLite StaticPool |
| `register_attendee` | D5 transaction, ordered failures, UUID4, race mapping, commit/refresh | Real concurrent DB cluster behavior |
| Public API with dependency-free router | Status codes, no auth requirement, no QR in response | Browser CORS preflight (covered by existing `test_cors.py`) |
| `PublicShell` | Brand header + footer without auth/nav chrome | Firebase login flows |
| `PublicEventPage` | Form behavior, disabled closed/full state, 409 messages | OAuth consent (attendees never sign in) |

## 1. Automated Test Matrix

| Test file | Coverage target | Key cases & invariants |
|---|---|---|
| `backend/tests/test_errors.py` | FR-1 | `event_closed`/`event_full`/`already_registered` → 409; `internal_error` → 500 |
| `backend/tests/test_validation.py` | FR-2, FR-3 | `extra="forbid"`, 255/64 bounds, whitespace-only → 422, trim/lowercase, blank organization → `None`, contact string, case-sensitive slug |
| `backend/tests/test_public_repository.py` | FR-4, US-1 | Public columns only; mixed-case mismatch → 404; no organizer/attendee/QR data; compiled MySQL SQL contains `FOR UPDATE` |
| `backend/tests/test_registration_service.py` | FR-5, US-3, US-4, US-5 | Duplicate → closed → full order, autobegin-safe commit/refresh, no `Session.begin()`, UUID4, email race, QR collision, MySQL-only contention or SQLite serial equivalent |
| `backend/tests/test_public_api.py` | FR-6 | 200/201/404/409/422/500, no Bearer, no QR in response or logs |
| `frontend/src/api/public.test.ts` | FR-7 | URLs, payloads, no token header, error propagation |
| `frontend/src/components/PublicShell.test.tsx` | FR-8 | Brand header + footer; no `Sign in`, organizer email, `Sign Out`, or organizer nav |
| `frontend/src/routes/PublicEventPage.test.tsx` | FR-8 | Details, form success, closed/full disable, specific 409 messages |
| `frontend/src/routes/routes.test.ts` | FR-8 | `/e/:slug` mounted unprotected and non-placeholder |

`frontend/vite.config.ts` uses `environment: 'node'`. Tests follow the existing `renderToString` + `MemoryRouter`/provider + exported async helper pattern; do not add `jsdom` or `@testing-library/react`.

## 2. Reference Fixtures

```python
FIXED_NOW = "2026-11-27T09:00:00"

EVENT_OPEN = {
    "id": 10,
    "slug": "k7f2q9ab",
    "title": "Research Seminar",
    "description": "Annual research seminar",
    "location": "Room 101",
    "starts_at": "2026-12-05T09:00:00",
    "ends_at": "2026-12-05T12:00:00",
    "capacity": 3,
    "status": "open",
    "registered_count": 2,
}

EVENT_CLOSED = {"id": 11, "slug": "m9x4p1cd", "status": "closed", "capacity": 10}
EVENT_FULL = {"id": 12, "slug": "z8q1w2ef", "status": "open", "capacity": 1, "registered_count": 1}

CASE_MISMATCH_SLUG = "K7f2q9ab"

REGISTRATION_INPUT = {
    "full_name": "  Jane Doe  ",
    "email": "  Jane@Example.com  ",
    "organization": "  Example Corp  ",
    "contact_number": "  123456789  ",
}

NORMALIZED_INPUT = {
    "full_name": "Jane Doe",
    "email": "jane@example.com",
    "organization": "Example Corp",
    "contact_number": "123456789",
}

WHITESPACE_ONLY_INPUT = {
    "full_name": "   ",
    "email": "jane@example.com",
    "organization": None,
    "contact_number": "123456789",
}

EXTRA_FIELD_PAYLOAD = {
    "full_name": "Jane Doe",
    "email": "jane@example.com",
    "contact_number": "123456789",
    "organizer_id": 1,
    "qr_token": "must-not-be-accepted",
}

UUID_FIXTURE = "550e8400-e29b-41d4-a716-446655440000"
MYSQL_FOR_UPDATE_SQL_EXPECTATION = "FOR UPDATE"
```

`EVENT_FULL` exists only to force `event_full`; `EVENT_CLOSED` exists only to force `event_closed`. `CASE_MISMATCH_SLUG` must produce `404 event_not_found` even when MySQL collation would match. `uuid.uuid4` is patched to `UUID_FIXTURE` in service tests. No response in this matrix may contain `qr_token`.

## 3. Mandatory Constitution Compliance Matrix

| Rule ID | Invariant | Enforcement | Verification |
|---|---|---|---|
| Axiom 1 | MySQL is the single source of truth | Registration row is persisted; no client-side confirmation state is authoritative | `test_public_api.py`, manual DB check |
| Axiom 2 | Verify server-side | Event status/capacity/duplicate checked in service, never trusted from form | `test_registration_service.py` |
| Axiom 3 | Relational integrity enforced by schema | Existing FKs, uniques, and CHECK constraints reused; no schema change | `test_models.py`, migration check |
| Axiom 4 | Critical actions idempotent | Duplicate registration blocked; unique race mapped to `already_registered` | `test_registration_service.py` |
| Axiom 5 | Demo-scale simplicity | No queue/cache/email call in WS5 | Code review |
| Axiom 6 | Least privilege | Public projection excludes organizer/attendee/QR fields; `PublicShell` has no auth chrome | `test_public_repository.py`, `PublicShell.test.tsx` |
| Axiom 7 | Deployability by configuration | No new hardcoded origin/path/secret | Code review |
| Axiom 8 | Tests are part of done | Full matrix with red→green tasks | All automated suites |
| S1 | Firebase Auth only; attendees anonymous | Public endpoints have no auth dependency | `test_public_api.py` |
| S3 | Server resolves identity/event | Event resolved only from path slug, not client body | `test_public_api.py` |
| S4 | No tokens/secrets stored or returned | QR never in response/log; no Bearer used | `test_public_api.py`, code review |
| S6 | Duplicate never reveals QR | Duplicate path selects only `Registration.id` and returns code/message | `test_registration_service.py` |
| S8 | QR payload is UUID4 only | `uuid.uuid4()` stored in `qr_token`; no PII in token | `test_registration_service.py` |
| S9 | Restricted CORS | Existing middleware already allows POST | `test_cors.py` |
| S12 | Public input normalized | Email lowercased; fields trimmed; blank organization → `None`; contact string | `test_validation.py` |
| D1 | MySQL 8 InnoDB utf8mb4 | Existing DB/test config reused | Migration test |
| D2 | Foreign keys and cascades | `registrations.event_id → events.id ON DELETE CASCADE` | `test_models.py` |
| D3 | Unique constraints | `(event_id,email)` and `qr_token` uniqueness enforced | `test_registration_service.py` |
| D5 | Transactional capacity with row lock | Repository `SELECT ... FOR UPDATE` before count/insert; service commits once | `test_public_repository.py`, `test_registration_service.py` |
| D7 | Alembic only | No migration; no `create_all` | Code review |
| D9 | `email_status` enum | WS5 writes only `pending` | `test_public_api.py` |
| D10 | Naive local datetime | Public payload passes through naive strings | `test_public_api.py` |
| D11 | base62 slug | Slug stripped but case-sensitive with exact Python equality | `test_validation.py`, `test_public_repository.py` |
| §5 | Error body and statuses | 200/201/404/409/422/500 with `{code,message}` | `test_public_api.py`, `test_errors.py` |
| §6 | Milestone 1 scope discipline | Public registration form and UUID4 QR storage are in scope; PNG/email/check-in deferred to WS6/WS7; no accounts, cancellation, payments, or timezone work | Code review, manual QA runbook |

Not applicable to this feature: S2 (organizer dependency intentionally absent), S5 (no organizer-owned resource access), S7 (WS7), S10 (organizer allowlist not used by public routes), S11 (WS6), D4 (WS4 capacity creation rule), D6 (WS7), D8 (WS4 capacity-edit rule).

## 4. Manual QA & Exploratory Runbook

1. Start backend/frontend per README; confirm WS4 created event `k7f2q9ab` with capacity 100.
2. Open `/e/k7f2q9ab` → event details render inside the anonymous shell: brand header and footer are present; no `Sign in`, organizer email, `Sign Out`, or organizer nav appears even if an organizer is signed in elsewhere.
3. Submit `Jane Doe`, `Jane@Example.com`, `Example Corp`, `123456789` → `201` confirmation with normalized email and no QR.
4. Check MySQL: one row in `registrations` with `email_status=pending` and a UUID4 `qr_token`.
5. Submit the same email again → `409 already_registered`; confirmation contains no QR and backend logs contain no token.
6. Close the event via organizer dashboard and submit again → `409 event_closed`; public page disables the submit button.
7. Reopen, set capacity to current registration count, submit a new email → `409 event_full`; page shows the full message.
8. Submit whitespace-only name and an invalid email → `422 validation_error`; submit an extra `qr_token` field → `422 validation_error`.
9. Open `/e/K7f2q9ab` → `404 event_not_found`, even though MySQL collation is case-insensitive.
10. Open `/docs` and exercise both public endpoints without an Authorization header.
11. Verify no organizer email, attendee list, or QR token appears in any public response or shell markup.
