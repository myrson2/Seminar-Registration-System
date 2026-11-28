# WS5 Public Registration — Specification

**Feature folder:** `specs/feature/2026-11-27-ws5-public-registration/`
**Milestone:** M1 — Workstream WS5 (Public Registration)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Context & Motivation

WS4 supplies organizer-created events with server-generated slugs and shareable `/e/{slug}` links. [specs/roadmap.md](../../roadmap.md) defines WS5 as the public event page and registration form: validation/normalization, duplicate/closed/full handling, and a transactional capacity check.

`frontend/src/App.tsx` currently mounts `<PlaceholderPage title="Public Event" />` at `/e/:slug`. The file `frontend/src/routes/PublicEventPlaceholder.tsx` is an unused leftover and is deleted in T5. Attendees are anonymous (S1); they never authenticate and never receive an organizer token. QR PNG generation and ticket email are WS6; WS5 only stores the UUID4 token required by the `registrations` row (S8).

## 2. Approaches Considered & Decision

| Approach | Summary | Verdict |
|---|---|---|
| **A. Anonymous public API + transactional registration service** | Public slug lookup returns only public fields; POST locks the event row through the repository, checks duplicate/status/capacity, then inserts. | **SELECTED** — satisfies D5, S6, S8, S12, and `tech-stack.md` layer boundaries. |
| B. Reuse organizer-authenticated `GET /api/events/{id}` for the public page | Attendees would need a Bearer token or organizer ID. | Rejected — violates S1 and leaks organizer-scoped data. |
| C. Read-then-insert without a row lock | Simpler, but two concurrent registrations can exceed capacity. | Rejected — violates D5. |
| D. Return the QR token in the 201 response | Convenient for local demo. | Rejected — WS6 owns delivery; duplicate responses must never reveal QR (S6). |

## 3. Goals, Non-goals, Anti-goals

**Goals:**
- Implement FR-1…FR-9: error codes, schemas, normalization, public repository, transactional service, anonymous API, typed frontend wrappers, public page/form, and verification.
- Reuse the existing `events` and `registrations` tables; no migration and no new dependencies.
- Replace the `/e/:slug` placeholder with a working public registration page in a dedicated anonymous shell.

**Non-goals:**
- QR PNG generation, inline CID email, Resend delivery, and `email_status` transitions to `sent` (WS6).
- Check-in page and atomic check-in (WS7).
- Attendee accounts, login, cancellation, waitlists, payments, timezone conversion.

**Anti-goals:**
- Exposing `organizer_id`, attendee lists, QR tokens, or organizer-only fields on public endpoints.
- Returning an existing QR on duplicate registration (S6).
- Trusting client-supplied event IDs or identity instead of the slug path and server-side rules (S3-style authority).
- `any` at API boundaries, raw SQL interpolation, SQLAlchemy queries in services, or commits by tasks.

## 4. User Stories

- **US-1** GIVEN an organizer-created event slug, WHEN an attendee opens `/e/{slug}`, THEN they see public event details without signing in.
- **US-2** GIVEN an open event with capacity, WHEN an attendee submits valid details, THEN a registration row is created and a confirmation without a QR token is shown.
- **US-3** GIVEN the same email registering twice for the same event, WHEN the second submission occurs, THEN `409 already_registered` is returned and no existing QR is revealed.
- **US-4** GIVEN a closed or full event, WHEN an attendee submits, THEN `409 event_closed` or `409 event_full` is returned and the frontend explains why.
- **US-5** GIVEN two concurrent final-capacity submissions, WHEN both transactions run, THEN exactly one succeeds and the other returns `409 event_full` (D5).

## 5. Functional Requirements

- **FR-1 Error registration.** Extend `STATUS_BY_CODE`: `event_closed` → `409`, `event_full` → `409`, `already_registered` → `409`, `internal_error` → `500`. Reuse `event_not_found` → `404` and `validation_error` → `422` from WS4.
- **FR-2 Schemas.** Add `PublicEventOut`, `RegistrationCreate`, `RegistrationReceipt` in `app/schemas/registration.py`. `RegistrationCreate` accepts only `full_name`, `email`, `organization`, and `contact_number`, with `ConfigDict(extra="forbid")`; bounds are `255` for name/email/organization and `64` for contact, matching `001_initial_schema.py`. No organizer identity or QR input is accepted.
- **FR-3 Normalization.** `RegistrationCreate` normalizes with a Pydantic `model_validator(mode="before")`: trim name/email/organization/contact, lowercase email, coerce blank organization to `None`, then validate non-empty fields and simple email regex. Contact remains a string (S12). The slug is stripped by a pure helper but stays case-sensitive because D11 slugs are base62. No `email-validator` dependency is added, and services never re-instantiate a validated payload.
- **FR-4 Public repository.** `backend/app/repositories/public.py` owns all SQL for public lookup and registration persistence: `get_public_event_with_count`, `lock_event_for_registration`, `get_registration_count`, `find_registration_id_by_email`, and `add_registration`. Indexed slug lookups are followed by exact Python equality checks because MySQL `utf8mb4_0900_ai_ci` is case-insensitive. Duplicate lookup selects only `Registration.id`, never QR data.
- **FR-5 Registration service.** `backend/app/services/registration.py` owns the transaction boundary and business rules without raw SQLAlchemy queries or FastAPI objects. It uses autobegin-compatible `try/commit/refresh/except/rollback`, a savepoint for the insert, ordered checks duplicate → closed → full, and `uuid.uuid4()` token generation. It captures `event.title` from the locked event and returns a complete `RegistrationReceipt` without requiring an `event_title` column on `Registration`.
- **FR-6 Public API.** `GET /api/public/events/{slug}` → `200 PublicEventOut`; `POST /api/public/events/{slug}/registrations` → `201 RegistrationReceipt`. Neither endpoint uses `get_current_organizer` or a Bearer token. Routers contain no SQL, business rules, or transaction management.
- **FR-7 Frontend API wrappers.** `frontend/src/api/public.ts` exposes `getPublicEvent(slug)` and `registerAttendee(slug, payload)` using `apiFetch` without a token; no `any`.
- **FR-8 Public page.** Replace the placeholder with `PublicEventPage` at `/e/:slug`, rendered inside a new anonymous `PublicShell` with a brand header and `SiteFooter`. `PublicShell` must not use `AppShell`, `useAuth`, organizer nav links, `Sign in`, organizer email, or `Sign Out`, even if organizer state exists. Show details, status, `registered_count/capacity`, form validation, success confirmation, and specific 409 messages. Disable submit for closed/full events.
- **FR-9 Verification.** `.venv\Scripts\python -m pytest`, `npm.cmd run test`, `npm.cmd run lint`, `npm.cmd run build`; Vitest stays node/`renderToString`; no commits.

## 6. Non-Functional Requirements

- **Security/privacy:** S1 (anonymous attendees), S3 (server resolves event from slug), S4 (no token/QR in responses or logs), S6 (duplicate hides QR), S8 (UUID4 only), S9 (existing CORS allows POST), S12 (normalization).
- **Data integrity:** D1, D2, D3, D5, D7, D9, D10, D11.
- **Testing:** red → green tasks; no live Google/Resend calls; deterministic UUID injection and fixed clock; autobegin-compatible service tests.
- **Simplicity:** no queues, caches, Docker, or new dependencies.

## 7. Acceptance Criteria Checklist

- [ ] `GET /api/public/events/{slug}` returns only public fields and no organizer/attendee/QR data.
- [ ] Missing slug and mixed-case mismatch both return `404 event_not_found`.
- [ ] Valid submission returns `201` with no `qr_token` and `email_status = pending`.
- [ ] Whitespace-only required fields and malformed emails return `422 validation_error`; extra fields are rejected.
- [ ] Duplicate email returns `409 already_registered` with no QR in body or logs.
- [ ] Closed/full events return `409 event_closed` / `409 event_full`.
- [ ] Concurrent final-capacity submissions yield exactly one `201` and one `409 event_full` on MySQL; SQLite checks compiled `FOR UPDATE` SQL instead.
- [ ] Email is lowercased; name/org/contact are trimmed; contact remains a string.
- [ ] `/e/:slug` renders the real public page inside `PublicShell`; no auth chrome or organizer nav appears; placeholder files are gone.
- [ ] Services contain no SQLAlchemy queries; repositories contain no HTTP/auth logic.
- [ ] All checks pass and no task commits.
