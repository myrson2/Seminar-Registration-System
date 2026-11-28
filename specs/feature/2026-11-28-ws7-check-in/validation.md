# WS7 Check-in — Validation

**Feature folder:** `specs/feature/2026-11-28-ws7-check-in/`
**Milestone:** M1 — Workstream WS7 (Check-in)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 0. Seams Under Test

| Seam | Catches | Misses |
|---|---|---|
| `CheckInRequest` validator | Malformed, uppercase, extra fields, whitespace | Real scanner hardware behavior |
| `get_owned_event` | Cross-organizer access, IDOR | Firebase token compromise |
| `get_registration_by_token` | Unknown token lookup | Token collision beyond DB unique |
| `claim_check_in` | Double transition, timestamp overwrite, race loser | Multi-node DB topology beyond M1 |
| `check_in_attendee` | Result ordering, matrix, second-precision normalization, pre-commit capture | Frontend rendering bugs |
| Error map | 404/409/422 contract drift | Reverse-proxy status rewriting |
| `checkInAttendee` client | Wrong URL/method/body/auth header | Backend routing misconfiguration |
| `loadCheckInEvent` | Non-owned event URL access on mount, expired session 401 | Background event updates after load |
| `handleCheckInAction` | UI state/error handling, input reset | Browser event timing |
| Protected route | Anonymous check-in access | Production token expiry UX |

## 1. Automated Test Matrix

| Test file | Coverage target | Key cases & invariants |
|---|---|---|
| `backend/tests/test_check_in_schemas.py` | FR-1, US-5 | Canonical UUID4 accepted; uppercase/UUIDv1/blank/padded/extra-field rejected; result shape has no `qr_token` |
| `backend/tests/test_errors.py` | FR-2, US-4, US-5 | `wrong_event` → 409; `not_found` → 404; `invalid_token` unchanged at 401 |
| `backend/tests/test_check_in_repository.py` | FR-3, US-2, US-3 | Conditional UPDATE; first rowcount 1; rowcount 0 reads stored timestamp; DB exception rollback; no unconditional write |
| `backend/tests/test_check_in_service.py` | FR-4, US-2–US-6 | Ownership first; wrong event; unknown token; fixed `now`; microsecond truncation (`replace(microsecond=0)`); timezone-aware rejection; closed-event check-in; pre-commit scalar capture (no post-commit lazy `SELECT`); first/repeat/race results; no `Session.begin()` |
| `backend/tests/test_check_in_api.py` | FR-5, US-1–US-6 | 200 result matrix; 401/403/404/409/422 statuses; exact envelope; no `qr_token` in body |
| `backend/tests/test_alembic_config.py` | FR-8 | Head remains `001`; no WS7 migration |
| `frontend/src/api/events.test.ts` | FR-6 | URL, POST, Bearer token, `{token}` body, typed result |
| `frontend/src/routes/CheckInPage.test.tsx` | FR-7 | Mount-time `loadCheckInEvent` (title header, `404` Event not found, `401` logout/redirect); pure action success/repeat/error states; input reset; trimmed input; no `qr_token` render |
| `frontend/src/routes/routes.test.ts` | FR-7 | Route registry expands from 6 to 7 (`ROUTES.CHECK_IN`); `/events/12/check-in` protected redirect |
| `frontend/src/routes/dashboard.test.ts` | FR-7 | Dashboard exposes Check-in link beside View Attendees on event cards |
| Full backend + frontend suites | FR-8 | `.venv\Scripts\python -m pytest`; `npm.cmd --prefix frontend run test`, `lint`, `build` green |

## 2. Reference Fixtures

```python
from datetime import datetime

CHECKED_IN_AT = datetime(2026, 11, 28, 10, 20, 0)
MICROSECOND_NOW = datetime(2026, 11, 28, 10, 20, 0, 789123)
VALID_TOKEN = "3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b"
OTHER_EVENT_TOKEN = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"
UNKNOWN_TOKEN = "99999999-9999-4999-8999-999999999999"
INVALID_TOKENS = [
    "3F2B8C1E-4A5D-4E6F-8A9B-0C1D2E3F4A5B",
    "3f2b8c1e-4a5d-1e6f-8a9b-0c1d2e3f4a5b",
    "  3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b",
    "../3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b",
    "",
]

EVENT_FIXTURE = {"id": 12, "organizer_id": 1, "slug": "k7f2q9ab"}
OTHER_EVENT_FIXTURE = {"id": 13, "organizer_id": 1}
FOREIGN_EVENT_FIXTURE = {"id": 14, "organizer_id": 2}

ATTENDEE_FIXTURE = {
    "id": 123,
    "event_id": 12,
    "full_name": "Jane Doe",
    "email": "jane@example.com",
    "qr_token": VALID_TOKEN,
    "checked_in_at": None,
}

EXPECTED_RESULT = {
    "result": "checked_in",
    "checked_in_at": "2026-11-28T10:20:00",
    "attendee": {
        "full_name": "Jane Doe",
        "email": "jane@example.com",
        "checked_in_at": "2026-11-28T10:20:00",
    },
}
```

`CHECKED_IN_AT` is naive local time per D10. `qr_token` appears only in fixtures/DB seeding, never in API response assertions.

## 3. Mandatory Constitution Compliance Matrix

| Rule ID | Invariant | Enforcement | Verification |
|---|---|---|---|
| Axiom 1 | MySQL is the single source of truth | `checked_in_at` is committed in MySQL; UI only reflects DB state | `test_check_in_repository.py`, manual DB check |
| Axiom 2 | Verify server-side on every protected action | Route uses `get_current_organizer`; service calls `get_owned_event` before lookup | `test_check_in_api.py`, `test_check_in_service.py` |
| Axiom 3 | Relational integrity enforced by schema | Existing `qr_token` unique and FK constraints reused; no new schema bypass | `test_models.py`, migration-head check |
| Axiom 4 | Critical actions are idempotent | Conditional update and row-count-zero result make repeat scans safe | `test_check_in_repository.py`, `test_check_in_api.py` |
| Axiom 5 | Demo-scale simplicity | No queue/cache/camera/object storage; one lookup + one update | Code review |
| Axiom 6 | Least privilege | Organizer sees only owned event check-in results | `test_check_in_api.py` |
| Axiom 7 | Deployability by configuration | No new hardcoded host, secret, or env-dependent branch | Code review |
| Axiom 8 | Tests are part of done | Full red → green matrix; backend/frontend/build gates | All suites |
| S1 | Firebase Auth only; attendees anonymous | Check-in route requires organizer Firebase token; QR remains bearer capability | `test_check_in_api.py` |
| S2 | Shared organizer dependency | `get_current_organizer` is the only identity source | `test_check_in_api.py` |
| S3 | Identity from token claims only | No organizer ID in request body or query string | `test_check_in_api.py` |
| S4 | No secrets/tokens in logs or DB | No Firebase token, `qr_token`, or full PII logged; errors generic | `caplog` assertions, code review |
| S5 | Non-owned resources masked 404 | `get_owned_event` runs before token lookup; response `event_not_found` | `test_check_in_api.py`, `test_check_in_service.py` |
| S6 | Duplicate registration never reveals QR | WS5 path unchanged; check-in response never includes QR | `test_check_in_schemas.py` |
| S7 | Atomic check-in; second scan `already_checked_in`; wrong event `wrong_event` | D6 conditional UPDATE + explicit result matrix | `test_check_in_repository.py`, `test_check_in_service.py`, `test_check_in_api.py` |
| S8 | QR payload UUID4 only | Validator reuses `is_uuid4_token`; no PII in token | `test_check_in_schemas.py` |
| S9 | Restricted CORS | Existing app middleware unchanged | `test_cors.py` |
| S10 | Organizer allowlist | Existing `get_current_organizer` enforcement reused | `test_auth_api.py` |
| S11 | Resend fallback without key | Not applicable to check-in; email behavior unchanged | Code review |
| S12 | Public input normalized | UI trims scanner input; server rejects anything except canonical UUID4 | `CheckInPage.test.tsx`, `test_check_in_schemas.py` |
| D1 | MySQL 8 InnoDB `utf8mb4` | Existing schema reused | Migration/config test |
| D2 | Foreign keys | Existing `registrations.event_id → events.id` reused | `test_models.py` |
| D3 | Unique constraints | Existing unique `qr_token` reused for lookup | `test_check_in_repository.py` |
| D4 | `CHECK (capacity > 0)` | Not modified by WS7 | Existing schema tests |
| D5 | Transactional capacity check | Not modified by WS7 | Existing registration tests |
| D6 | `UPDATE ... WHERE checked_in_at IS NULL` | `claim_check_in` uses conditional UPDATE and rowcount | `test_check_in_repository.py` |
| D7 | Alembic only | No revision; head remains `001` | `test_alembic_config.py` |
| D8 | Capacity floor | Not modified by WS7 | Existing event tests |
| D9 | `email_status` enum | Not modified by WS7 | Existing delivery tests |
| D10 | Naive local datetime | Fixed naive fixture; production uses `datetime.now().replace(microsecond=0)` matching MySQL 8 `DATETIME` | `test_check_in_service.py` |
| D11 | Server-generated base62 slugs | Not modified by WS7 | Existing slug tests |
| §5 | Error body and statuses | `{code,message}` with 200/401/403/404/409/422 as specified | `test_errors.py`, `test_check_in_api.py` |
| §6 | M1 scope discipline | Token input page in scope; camera scanning deferred to M2 | Code review, manual QA |

## 4. Manual QA & Exploratory Runbook

1. Start backend and frontend per README; sign in as an allowlisted organizer.
2. Create/open an event, register an attendee through `/e/{slug}`, and obtain the QR token from the local ticket log or seeded fixture.
3. From the dashboard, click **Check-in** for that event; confirm `/events/{id}/check-in` is reachable only while signed in and displays the event title header.
4. Submit the valid UUID4 token; confirm input resets to empty, `checked_in` badge appears with attendee name/email and timestamp; confirm no `qr_token` is displayed.
5. Submit the same token again; confirm `already_checked_in` badge appears with the exact same timestamp.
6. Submit a token from another event; confirm error message `This ticket belongs to a different event` and no timestamp changes.
7. Submit an unknown UUID4; confirm error message `Ticket not found`.
8. Submit `ABC`, uppercase UUID, or blank text; confirm error message `Invalid QR token`. (Submitting padded valid UUID4 in UI succeeds after auto-trim, while direct untrimmed API POST returns `422 validation_error`).
9. As organizer B, open organizer A’s check-in URL; confirm page immediately renders `Event not found` on mount without exposing token input.
10. Sign out and reload; confirm redirect to `/login?next=...`.
11. Open `/docs` and verify `POST /api/events/{event_id}/check-in` contract and 200/404/409/422 responses.
12. Inspect DB: exactly one `checked_in_at`; no `qr_token` in API responses or logs; run full checks and confirm no commit.
