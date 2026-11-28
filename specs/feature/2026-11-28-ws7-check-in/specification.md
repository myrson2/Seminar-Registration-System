# WS7 Check-in — Specification

**Feature folder:** `specs/feature/2026-11-28-ws7-check-in/`
**Milestone:** M1 — Workstream WS7 (Check-in)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Context & Motivation

[specs/roadmap.md](../../roadmap.md) defines WS7 as “Check-in page; `POST /events/{id}/check-in`; atomic update; result matrix; ownership enforcement.” [WS2 Data Layer](../2026-11-27-ws2-data-layer/specification.md) already created `registrations.qr_token` and nullable `registrations.checked_in_at`; [WS5 Public Registration](../2026-11-27-ws5-public-registration/specification.md) stores a canonical lowercase UUID4 token; [WS6 QR & Email](../2026-11-27-ws6-qr-email/specification.md) delivers that token as a QR image. No schema change is needed.

The current backend has read-only attendance status (`AttendeeOut.checked_in_at`) but no check-in write path, no lookup by `qr_token`, no conditional update, and no `wrong_event` error mapping. The frontend attendee table shows status but offers no token-entry check-in page. WS7 closes those gaps without adding camera scanning (M2).

## 2. Approaches Considered & Decision

| Approach | Summary | Verdict |
|---|---|---|
| **A. Owner-scoped atomic claim service** | Router authenticates organizer, service verifies event ownership, repository looks up token and performs `UPDATE ... WHERE checked_in_at IS NULL`; row count decides first/repeat result. | **SELECTED** — satisfies S5, S7, D6 and keeps SQL in the repository. |
| B. Check in by `registration_id` from attendee list | Simpler lookup, but QR tickets carry only UUID4 tokens, not DB IDs. | Rejected — conflicts with S8 and the scanner workflow. |
| C. Read row in service, then unconditional update | Fewer SQL statements. | Rejected — race allows double transition and violates D6/Axiom 4. |
| D. HTTP 409 for repeated scan | Treats idempotent replay as an error. | Rejected — constitution §5 requires `200 already_checked_in`. |
| E. Camera scanning in M1 | Browser camera + decoder dependency. | Rejected — explicitly out of scope until M2. |

**Token failure decision (SELECTED):** malformed token → `422 validation_error`; unknown but well-formed UUID4 → `404 not_found`; token belonging to another event → `409 wrong_event`; missing/invalid Firebase token → `401 invalid_token`. This reserves `invalid_token` for auth only, matching S1/S2 and the existing error map. **Rejected:** using `401 invalid_token` for QR failures, which would make the UI trigger reauthentication for a ticket problem.

## 3. Goals, Non-goals, Anti-goals

**Goals:**
- Implement FR-1…FR-8: request/response schemas, error mapping, lookup/claim repository, service result matrix, API route, frontend API/page/routing, and verification.
- Record attendance exactly once with a naive local `checked_in_at` timestamp (D6, D10).
- Give organizers a protected token-entry check-in page linked from the dashboard.

**Non-goals:**
- Database migration; `checked_in_at` already exists.
- Camera scanning, offline mode, waitlist/cancellation, attendee accounts, analytics (M2/M3).
- Changing public registration, email delivery, or the existing attendee-list envelope.
- Removing `qr_token` from the existing `AttendeeOut` (separate breaking change).

**Anti-goals:**
- Trusting client-supplied organizer identity or event ownership.
- Returning `qr_token` in check-in responses or logs.
- Overwriting the first check-in timestamp.
- Revealing whether another organizer’s event exists (non-owned event must mask as `404 event_not_found`).

## 4. User Stories

- **US-1** GIVEN an organizer owns an event, WHEN they open `/events/{id}/check-in` and submit a ticket token, THEN the system validates the token against that event and returns a result without asking for attendee credentials.
- **US-2** GIVEN a valid token for an un-checked-in attendee of the owned event, WHEN check-in runs, THEN `checked_in_at` is set once and the response is `200 checked_in` with minimal attendee details.
- **US-3** GIVEN the same token is submitted again, WHEN check-in runs, THEN the response is `200 already_checked_in` and the original `checked_in_at` is unchanged.
- **US-4** GIVEN a token belonging to a different event, WHEN check-in runs against the owned event, THEN the response is `409 wrong_event` and neither row is modified.
- **US-5** GIVEN a malformed token or an unknown well-formed UUID4, WHEN check-in runs, THEN the response is `422 validation_error` or `404 not_found` respectively.
- **US-6** GIVEN an event owned by another organizer, WHEN any organizer submits a token for it, THEN the response is `404 event_not_found` before any token lookup occurs.

## 5. Functional Requirements

- **FR-1 Check-in schemas.** Create `backend/app/schemas/check_in.py` with `CheckInRequest`, `CheckInAttendee`, and `CheckInResult`. `CheckInRequest` uses `extra="forbid"` and validates `token` with the existing `is_uuid4_token`; blank, uppercase, UUIDv1, whitespace-padded, extra-field, or non-string input yields `422 validation_error`. `CheckInResult` always contains `result: Literal["checked_in", "already_checked_in"]`, `checked_in_at: datetime`, and `attendee: CheckInAttendee`. It never contains `qr_token`.
- **FR-2 Error mapping.** Add `"wrong_event": 409` and `"not_found": 404` to `STATUS_BY_CODE` in `backend/app/api/errors.py`. Existing `invalid_token: 401` remains auth-only. `DomainError("wrong_event", ...)` and `DomainError("not_found", "QR token not found")` must produce the standard `{code, message}` envelope.
- **FR-3 Repository.** Create `backend/app/repositories/check_in.py` with `get_registration_by_token(db, token) -> Registration | None` and `claim_check_in(db, registration_id, checked_in_at) -> tuple[bool, datetime]`. The claim executes `UPDATE registrations SET checked_in_at = :now WHERE id = :id AND checked_in_at IS NULL` (`synchronize_session=False`) wrapped in `try / db.commit() / except Exception: db.rollback(); raise`; `rowcount == 1` returns `(True, now)`, otherwise rollback, re-read the persisted timestamp, and return `(False, stored)`. No unconditional update and no `Session.begin()`.
- **FR-4 Service.** Create `backend/app/services/check_in.py` with `check_in_attendee(db, event_id, organizer_id, token, now=None) -> CheckInResult`. Order: `get_owned_event` → token lookup → `404 not_found` if absent → `409 wrong_event` if `registration.event_id != event_id` → return existing timestamp if already checked in → otherwise `claim_check_in`. Check-in succeeds regardless of `event.status` (`open` or `closed`). Pre-commit scalar extraction (`id`, `full_name`, `email`, `checked_in_at`) ensures `registration` is never lazy-reloaded after commit or rollback. Default `now = datetime.now()` is naive local time normalized with `.replace(microsecond=0)` to match MySQL 8 `DATETIME` precision (D10); timezone-aware `now` raises `ValueError`.
- **FR-5 API.** Add `POST /api/events/{event_id}/check-in` to `backend/app/api/events.py`, decorated with `response_model=CheckInResult`, depending on `get_current_organizer` and `get_db`. Router passes `organizer.id` and `payload.token` to the service and owns no SQL or business rules.
- **FR-6 Frontend API.** Add types `CheckInAttendee`, `CheckInResult`, and function `checkInAttendee(token: string, eventId: number, qrToken: string): Promise<CheckInResult>` in `frontend/src/api/events.ts` using `apiFetch` with `method: "POST"`, Bearer token, and JSON body `{token: qrToken}`.
- **FR-7 Frontend page & routing.** Add `frontend/src/routes/CheckInPage.tsx` with a protected `/events/:eventId/check-in` route using `AppShell`. On mount, it calls `getEvent(token, parsedEventId)` via exported `loadCheckInEvent` (supporting an `initialEvent` prop for Node SSR tests), displays the event title header, surfaces `"Event not found"` if the event is not owned or missing (S5), and logs out and redirects to `/login` on `401`. The token input form trims scanner input, clears the input field on check-in completion so `qr_token` is never retained in result state, displays `checked_in`/`already_checked_in` success badges with attendee details and formatted timestamp (never rendering `qr_token`), and maps errors to human-readable text (`wrong_event` → `"This ticket belongs to a different event"`, `not_found` → `"Ticket not found"`, `validation_error` or client blank/invalid token → `"Invalid QR token"`, `event_not_found` → `"Event not found"`, and auth errors → `"Authentication required. Please sign in again."`). Add a “Check-in” link beside “View Attendees” on `DashboardPage`. Export testable `loadCheckInEvent` and `handleCheckInAction` seams.
- **FR-8 Verification.** From `backend/`: `.venv\Scripts\python -m pytest`; from repo root: `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run lint`, `npm.cmd --prefix frontend run build`. Update `README.md` route/feature-suite tables; record `specs/context.md` only after implementation completes. No commits.

## 6. Non-Functional Requirements

- **Security:** S1/S2 auth via `get_current_organizer`; S3 identity from token claims only; S4 no tokens/secrets/full PII in logs; S5 non-owned event masked `404`; S7 atomic once-only check-in; S8 UUID4-only payload; S9 existing CORS; S10 allowlist inherited; S12 trimmed UI input plus strict server validation.
- **Data integrity:** D1/D2/D3 existing schema reused; D6 conditional update; D7 no migration; D10 naive local timestamp.
- **Performance:** one indexed token lookup plus one conditional update; demo scale ≤100 attendees.
- **Testability:** fixed `now`, canonical UUID4 fixtures, injected frontend action function, optional MySQL concurrency test mirroring WS5.

## 7. Acceptance Criteria Checklist

- [ ] Malformed token → `422 validation_error`; unknown canonical UUID4 → `404 not_found`.
- [ ] `wrong_event` → `409 wrong_event`; non-owned event → `404 event_not_found` with no token lookup.
- [ ] First valid scan → `200 checked_in` with `checked_in_at` and minimal attendee.
- [ ] Second scan → `200 already_checked_in` with the original timestamp unchanged.
- [ ] Concurrent claim yields exactly one `checked_in` and one `already_checked_in` (conditional update enforced).
- [ ] No `qr_token` appears in any check-in response, UI state, or log.
- [ ] Protected page and endpoint reject missing/invalid Firebase token with `401`.
- [ ] Dashboard links to the check-in page; route is protected.
- [ ] No Alembic revision; head remains `001`.
- [ ] Full backend/frontend checks pass and no task commits.
