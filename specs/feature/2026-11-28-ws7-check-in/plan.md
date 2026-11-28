# WS7 Check-in — Implementation Plan (1 day × 3h, hard cap 4h/day)

> **For agentic workers:** execute one task at a time, in order. Each step is a red → green vertical slice: write one failing test, observe failure, implement minimal code, verify pass. Do not commit; the owner commits on a feature branch.

**Goal:** Deliver owner-scoped, idempotent QR check-in with a result matrix and organizer token-entry UI.
**Architecture:** `frontend CheckInPage` → `api/events.ts` → `POST /api/events/{id}/check-in` → `services/check_in.py` → `repositories/check_in.py` → MySQL `registrations`.
**Tech Stack:** Python 3.14 · FastAPI 0.165.0 · SQLAlchemy 2.1.9 · Pydantic 2.14.4 · React 19 · TypeScript · Vite 8.3.8 · React Router 7.18.6. Backend commands use `.venv\Scripts\python -m <tool>` from `backend/`; frontend uses `npm.cmd`.
**Spec:** [specs/feature/2026-11-28-ws7-check-in/](./specification.md)

## Schedule

| Day | Focus Area | Tasks Included | Est. Time | Deliverable |
|---|---|---|---|---|
| 1 | Check-in contract, atomic backend, protected frontend UI, verification | T1 · T2 · T3 · T4 · T5 | 3h | Owner-scoped check-in with `checked_in`/`already_checked_in` and full tests green |

## Global Constraints

- Constitution: Axioms 1–8; S1–S5, S7–S10, S12; D1–D3, D5–D7, D10; §5–§6.
- No schema change, no Alembic revision, no new dependency, no commits.
- Identity and ownership come only from `get_current_organizer` + `get_owned_event`.
- D6 conditional update is mandatory in the repository; no read-then-unconditional-write.
- `invalid_token` remains a Firebase auth code; QR failures use `validation_error`, `not_found`, or `wrong_event`.
- Responses and UI never expose `qr_token`.
- Tests inject fixed `now`; no live Firebase, Resend, or network call.

## Prerequisite

WS1–WS6 are implemented: `registrations.qr_token` is a canonical lowercase UUID4, `checked_in_at` exists and is nullable, `get_current_organizer` and `get_owned_event` are available, and the attendee list already displays status. No `.env` change or DB bootstrap beyond the existing README steps is required.

## Review Focus

1. Ownership check precedes token lookup (`test_check_in_api.py`, `test_check_in_service.py`).
2. Conditional update preserves the first timestamp (`test_check_in_repository.py`).
3. Row-count-zero race path returns the stored timestamp (`test_check_in_repository.py`, optional MySQL concurrency test).
4. `wrong_event` maps to 409 and `not_found` maps to 404 (`test_errors.py`, `test_check_in_api.py`).
5. Malformed tokens return 422, not 500 (`test_check_in_schemas.py`).
6. Response schema contains no `qr_token` (`test_check_in_schemas.py`, `test_check_in_api.py`).
7. Microsecond truncation (`replace(microsecond=0)`) matches MySQL 8 `DATETIME` 0-fractional precision; timezone-aware `now` rejected; closed events permit check-in; pre-commit scalar capture prevents post-commit lazy-load `SELECT` (`test_check_in_service.py`).
8. Frontend route registry expands from 6 to 7 routes, protected check-in route redirects unauthenticated users to `/login?next=...`, and dashboard exposes check-in link (`routes.test.ts`, `dashboard.test.ts`).
9. Frontend API sends Bearer token and `{token}` body (`events.test.ts`).
10. UI `loadCheckInEvent` and `handleCheckInAction` seams handle header load, input reset, result cards, and error states deterministically (`CheckInPage.test.tsx`).
11. No migration is added; Alembic head remains `001` (`test_alembic_config.py`).

---

## Day 1: Check-in Contract, Atomic Update & Verification

### T1 — Schemas & Error Mapping (FR-1, FR-2)

**Files:** Create `backend/app/schemas/check_in.py`; modify `backend/app/api/errors.py`; test in `backend/tests/test_check_in_schemas.py`, `backend/tests/test_errors.py`.
**Interfaces:**
- Consumes: `token: str`, `DomainError` codes.
- Produces: `CheckInRequest`, `CheckInAttendee`, `CheckInResult`, `STATUS_BY_CODE["wrong_event"] = 409`, `STATUS_BY_CODE["not_found"] = 404`.

- [ ] Write failing tests for canonical UUID4 acceptance, bad tokens, response shape, and error mappings.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_check_in_schemas.py tests/test_errors.py` → FAIL.
- [ ] Implement schemas using `is_uuid4_token` and add the two error mappings.
- [ ] Re-run → PASS.

### T2 — Repository & Service (FR-3, FR-4)

**Files:** Create `backend/app/repositories/check_in.py`, `backend/app/services/check_in.py`; test in `backend/tests/test_check_in_repository.py`, `backend/tests/test_check_in_service.py`.
**Interfaces:**
- Consumes: `db: Session`, `token: str`, `registration_id: int`, `checked_in_at: datetime`, `event_id: int`, `organizer_id: int`, `now: datetime | None`.
- Produces: `get_registration_by_token(db, token) -> Registration | None`; `claim_check_in(db, registration_id, checked_in_at) -> tuple[bool, datetime]`; `check_in_attendee(db, event_id, organizer_id, token, now: datetime | None = None) -> CheckInResult`.

- [ ] Write failing tests for first claim, repeat claim, timestamp preservation, microsecond truncation (`replace(microsecond=0)`), timezone-aware `now` rejection, closed-event check-in, pre-commit scalar capture (no post-commit lazy-load `SELECT`), wrong event, unknown token, non-owned event, fixed `now`, DB-exception rollback, and row-count-zero race.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_check_in_repository.py tests/test_check_in_service.py` → FAIL.
- [ ] Implement token lookup, conditional claim with `try / commit / except / rollback`, and owner-scoped service result matrix without `Session.begin()`.
- [ ] Re-run → PASS.

### T3 — API Route (FR-5)

**Files:** Modify `backend/app/api/events.py`; test in `backend/tests/test_check_in_api.py`.
**Interfaces:**
- Consumes: `event_id: int`, `CheckInRequest`, `get_current_organizer`, `get_db`.
- Produces: `POST /api/events/{event_id}/check-in` → `200 CheckInResult`.

- [ ] Write failing tests for 200 first/repeat, 401 missing auth, 404 non-owned event, 404 unknown token, 409 wrong event, 422 malformed token, and no `qr_token` in body.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_check_in_api.py` → FAIL.
- [ ] Add the route delegating to `check_in_attendee(db, event_id, organizer.id, payload.token)`.
- [ ] Re-run → PASS.

### T4 — Frontend API, Page & Routing (FR-6, FR-7)

**Files:** Modify `frontend/src/api/events.ts`, `frontend/src/App.tsx`, `frontend/src/routes/index.ts`, `frontend/src/routes/DashboardPage.tsx`, `frontend/src/index.css`, `frontend/src/routes/routes.test.ts`, `frontend/src/routes/dashboard.test.ts`; create `frontend/src/routes/CheckInPage.tsx`, `frontend/src/routes/CheckInPage.test.tsx`; test in `frontend/src/api/events.test.ts`.
**Interfaces:**
- Consumes: `token: string`, `eventId: number`, `qrToken: string`, `CheckInResult`.
- Produces: `checkInAttendee(token, eventId, qrToken) -> Promise<CheckInResult>`; `loadCheckInEvent(options) -> Promise<void>`; `handleCheckInAction(options) -> Promise<void>`; protected `/events/:eventId/check-in`.

- [ ] Write failing API tests for URL, POST method, Bearer header, and `{token}` body.
- [ ] Write failing page/action tests for mount-time `loadCheckInEvent` (title header, `404` Event not found, `401` logout/redirect), input reset on completion, success, repeat, wrong-event, unknown-token, malformed-token, missing-auth, and no `qr_token` rendering.
- [ ] Write failing route and dashboard tests verifying `appRoutes` length increases from 6 to 7 with `ROUTES.CHECK_IN`, unauthenticated `/events/12/check-in` redirects to `/login?next=...`, and event cards render a “Check-in” link.
- [ ] Run `npm.cmd --prefix frontend run test` → FAIL.
- [ ] Implement API function, `loadCheckInEvent` and `handleCheckInAction` seams, page, route registry entry, protected route, dashboard link, and minimal CSS.
- [ ] Re-run `npm.cmd --prefix frontend run test` → PASS.

### T5 — Full Verification & Docs (FR-8)

**Files:** Modify `README.md`; review all touched files. No new production code.
**Interfaces:**
- Produces: green backend/frontend checks, updated route/feature-suite tables, clean working state.

- [ ] Confirm Alembic head is still `001` and no migration file was added.
- [ ] Run `.venv\Scripts\python -m pytest` → PASS.
- [ ] Run `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run lint`, `npm.cmd --prefix frontend run build` → PASS.
- [ ] Update `README.md` route table with `/events/:eventId/check-in` and feature-suite table with WS7.
- [ ] Run `git status` → no task commit. After all verification, update `specs/context.md` per Phase 4.

**Day 1 Definition of Done:** all five tasks are red → green in order; backend and frontend suites pass; no schema change; no commits.
