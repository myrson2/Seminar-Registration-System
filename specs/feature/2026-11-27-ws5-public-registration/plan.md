# WS5 Public Registration — Implementation Plan (2 days × 3h, hard cap 4h/day)

> **For agentic workers:** execute one task at a time, in order. Each step is a red → green vertical slice: write one failing test, observe failure, implement minimal code, verify pass. Do not commit; the owner commits on a feature branch.

**Goal:** Deliver anonymous public event lookup and transactional attendee registration with normalized input, explicit failure semantics, and a working `/e/:slug` page.
**Architecture:** `backend/app/api/public.py` → `backend/app/services/registration.py` → `backend/app/repositories/public.py` → `backend/app/models/registration.py`; `frontend/src/api/public.ts` → `PublicEventPage` inside `PublicShell`.
**Tech Stack:** Python 3.14 · FastAPI 0.165.0 · SQLAlchemy 2.1.9 · Pydantic 2.14.4 · React 19.3.1 · Vitest · Pytest. Commands use the uv-created venv: `.venv\Scripts\python -m <tool>`; frontend uses `npm.cmd`.
**Spec:** [specs/feature/2026-11-27-ws5-public-registration/](./specification.md)

## Schedule

| Day | Focus Area | Tasks Included | Est. Time | Deliverable |
|---|---|---|---|---|
| 1 | Public read + transactional registration | T1 · T2 · T3 | 3h | Anonymous read/register API with D5 transaction |
| 2 | Frontend public page + verification | T4 · T5 · T6 | 3h | Working `/e/:slug` form and full green checks |

## Global Constraints

- Constitution: Axioms 1–8; S1, S3, S4, S6, S8, S9, S12; D1, D2, D3, D5, D7, D9, D10, D11; §5 status codes.
- Attendees never authenticate; public endpoints do not use `get_current_organizer`.
- Public projection must exclude `organizer_id`, `id`, attendee rows, and `qr_token`.
- Registration accepts the event only by slug from the path; no client-supplied event ID or identity.
- Routers own HTTP only; services own business rules and transaction boundaries; repositories own all SQLAlchemy queries, row locks, and persistence calls.
- Session is autobegin with `expire_on_commit=True`: never call `Session.begin()` inside a service; use `try/commit/refresh/except/rollback` and `begin_nested()` for the insert savepoint.
- `SELECT ... FOR UPDATE` + count + insert in one transaction; no read-then-insert race.
- No Alembic revision, no new dependency, no new env var, no `create_all`, no commits.

## Prerequisite

WS4 is implemented: event slugs exist and `events.status` is `open | closed`. Owner has completed README database bootstrap.

## Review Focus

1. Duplicate email returns `409 already_registered` without revealing QR (`test_public_api.py`).
2. Closed and full events return distinct `409` codes (`test_registration_service.py`).
3. Final-capacity contention is enforced by a repository-level MySQL `FOR UPDATE` statement and a guarded MySQL-only runtime test (`test_registration_service.py`).
4. Public event payload contains no organizer/attendee/QR fields (`test_public_repository.py`).
5. Email lowercased, blank organization normalized, contact kept as string, whitespace-only rejected, extra fields rejected, slug case-sensitive (`test_validation.py`).
6. Service commits and refreshes without `Session.begin()`, and returns `RegistrationReceipt` with `event_title` (`test_registration_service.py`).
7. Frontend disables submit for closed/full and renders inside `PublicShell` with no auth chrome (`PublicEventPage.test.tsx`, `PublicShell.test.tsx`, `routes.test.ts`).

---

## Day 1: Public Read & Transactional Registration

### T1 — Schemas, Error Codes & Normalization (FR-1, FR-2, FR-3)

**Files:** Modify `backend/app/api/errors.py`; create `backend/app/schemas/registration.py`, `backend/app/core/validation.py`; test in `backend/tests/test_errors.py`, `backend/tests/test_validation.py`.
**Interfaces:**
- Consumes: `DomainError`, `RequestValidationError`, raw public input dicts.
- Produces: `PublicEventOut`, `RegistrationCreate` with `extra="forbid"` and pre-validator normalization, `RegistrationReceipt`; `normalize_event_slug`.

- [ ] Write failing tests for 409 codes, `internal_error` → 500, whitespace-only rejection, extra-field rejection, max lengths, trim/lowercase, email regex, and case-sensitive slug handling.
- [ ] Observe FAIL.
- [ ] Implement schemas, status mappings, Pydantic pre-normalization, and pure slug normalization.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_errors.py tests/test_validation.py` → PASS.

### T2 — Public Repository & Event Lookup (FR-4, FR-6)

**Files:** Create `backend/app/repositories/public.py`, `backend/app/api/public.py`; modify `backend/app/main.py`; test in `backend/tests/test_public_repository.py`, `backend/tests/test_public_api.py`.
**Interfaces:**
- Consumes: `Event`, `Registration`, raw slug string.
- Produces: `get_public_event_with_count`, `lock_event_for_registration`, `get_registration_count`, `find_registration_id_by_email`, `add_registration`; `GET /api/public/events/{slug}` → `200 PublicEventOut`.

- [ ] Write failing tests for public projection, mixed-case mismatch → `404 event_not_found`, absence of QR/organizer fields, and compiled MySQL SQL containing `FOR UPDATE`.
- [ ] Observe FAIL.
- [ ] Implement repository-owned queries with exact Python slug equality and mount public router at `/api/public`.
- [ ] Run targeted pytest → PASS.

### T3 — Transactional Registration Service & API (FR-5, FR-6)

**Files:** Create `backend/app/services/registration.py`; modify public router; test in `backend/tests/test_registration_service.py`, `backend/tests/test_public_api.py`.
**Interfaces:**
- Consumes: repository helpers, validated `RegistrationCreate`, `uuid.uuid4`.
- Produces: `POST /api/public/events/{slug}/registrations` → `201 RegistrationReceipt`.

- [ ] Write failing tests for success, duplicate, closed, full, unique-race mapping, QR collision, commit/refresh, and absence of `Session.begin()`.
- [ ] Observe FAIL.
- [ ] Implement autobegin-safe `try/commit/refresh/except/rollback`, savepoint insert, ordered checks, UUID4 insert, and `RegistrationReceipt` assembly with captured `event_title`.
- [ ] Run `.venv\Scripts\python -m pytest` → PASS.

**Day 1 Definition of Done:** public read/register APIs pass; service has no SQL; no QR in response; no commits.

---

## Day 2: Frontend Public Page & Verification

> **Test environment note (T5/T6):** `frontend/vite.config.ts` sets `environment: 'node'`. Continue the repo's `renderToString` + `MemoryRouter`/provider + exported async helper pattern; do not add `jsdom` or `@testing-library/react`.

### T4 — Typed Public API Wrappers (FR-7)

**Files:** Create `frontend/src/api/public.ts`, `frontend/src/api/public.test.ts`.
**Interfaces:**
- Produces: `getPublicEvent(slug)`, `registerAttendee(slug, payload)`.

- [ ] Write failing tests for URLs, payloads, no Bearer header, and error propagation.
- [ ] Observe FAIL.
- [ ] Implement wrappers with `apiFetch`; no `any`.
- [ ] Run `npm.cmd run test` → PASS.

### T5 — Public Event Page & Anonymous Shell (FR-8)

**Files:** Create `frontend/src/routes/PublicEventPage.tsx`, `frontend/src/routes/PublicEventPage.test.tsx`, `frontend/src/components/PublicShell.tsx`, `frontend/src/components/PublicShell.test.tsx`; modify `frontend/src/App.tsx`, `frontend/src/routes/index.ts`, `frontend/src/routes/routes.test.ts`; remove `frontend/src/routes/PublicEventPlaceholder.tsx`.
**Interfaces:**
- Produces: unprotected `/e/:slug` route with event details, form, success state, 409 messages, and `PublicShell` with no auth chrome.

- [ ] Write failing tests for details render, disabled closed/full submit, successful submit, duplicate/closed/full messages, route non-placeholder status, and absence of `Sign in`, organizer email, `Sign Out`, and organizer nav.
- [ ] Observe FAIL.
- [ ] Implement page, anonymous shell, and route replacement; mark `ROUTES.PUBLIC_EVENT` non-placeholder.
- [ ] Run `npm.cmd run test` → PASS.

### T6 — Full Verification (FR-9)

**Files:** No new production files; review all touched files.
**Interfaces:**
- Produces: green backend/frontend checks and clean working state.

- [ ] Run `.venv\Scripts\python -m pytest` → PASS.
- [ ] Run `npm.cmd run test`, `npm.cmd run lint`, `npm.cmd run build` → PASS.
- [ ] Run `git status` → no task commit.

**Day 2 Definition of Done:** public lifecycle works locally; all checks green; no commits.
