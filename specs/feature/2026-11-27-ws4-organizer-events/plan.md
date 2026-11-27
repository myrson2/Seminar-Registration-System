# WS4 Organizer Events — Implementation Plan (3 days × 3h, hard cap 4h/day)

> **For agentic workers:** execute one task at a time, in order. Each step is a red → green vertical slice: write one failing test, observe failure, implement minimal code, verify pass. Do not commit; the owner commits on a feature branch.

**Goal:** Deliver owner-scoped event CRUD, slug generation, open/close, capacity rules, attendee list, resend email, and the minimal frontend needed to use them.
**Architecture:** `backend/app/api/events.py` → `backend/app/services/events.py` → `backend/app/repositories/events.py` → `backend/app/models/event.py`; `frontend/src/api/events.ts` → `CreateEventPage` / `DashboardPage` / `EventAttendeesPage`.
**Tech Stack:** Python 3.14 · FastAPI 0.165.0 · SQLAlchemy 2.1.9 · Pydantic 2.14.4 · React 19.3.1 · Vitest · Pytest. Commands use the uv-created venv: `.venv\Scripts\python -m <tool>`; frontend uses `npm.cmd`.
**Spec:** [specs/feature/2026-11-27-ws4-organizer-events/](./specification.md)

## Schedule

| Day | Focus Area | Tasks Included | Est. Time | Deliverable |
|---|---|---|---|---|
| 1 | Schemas, slug, owner-scoped read/write core | T1 · T2 · T3 · T4 | 3h | Create/list/get endpoints with masked ownership |
| 2 | Rules, status, attendees, resend | T5 · T6 · T7 | 3h | PATCH/open/close/registrations/resend with full failure mapping |
| 3 | Frontend integration | T8 · T9 · T10 | 3h | Working create form, dashboard actions, attendees page |

## Global Constraints

- Constitution: Axioms 1–8; S1, S2, S3, S4, S5, S9, S10, S11, S12; D1, D2, D3, D4, D7, D8, D9, D10, D11; §5 status codes.
- Identity only from `get_current_organizer`; no client-supplied organizer ID.
- Every event/registration query filters by owner in SQL before hydration.
- Cross-owner access returns masked `404`, never `403`.
- No new Alembic revision; no `create_all`; no live Google or Resend calls in tests. Consume `RESEND_API_KEY` / `RESEND_FROM` through `Settings`, never raw `os.environ`.
- No task commits.

## Prerequisite

Owner has already completed README steps: `.env` files, MySQL databases `seminar_registration` and `seminar_registration_test`, and `.venv\Scripts\python -m alembic upgrade head`.

## Review Focus

1. Cross-owner event ID → identical `404` to missing ID (`test_events_api.py`).
2. Capacity below registration count → `409 capacity_below_registration_count` (`test_events_service.py`).
3. Slug collision retry with seeded RNG (`test_slug.py`, `test_events_service.py`).
4. Naive datetime validation and `starts_at < ends_at` → `422` for create and merged partial PATCH (`test_event_schemas.py`, `test_events_service.py`).
5. Resend fallback without Resend key → `email_status = skipped`, no network (`test_email_fallback.py`).
6. Dashboard no longer hides backend failure behind the temporary 404 fallback (`dashboard.test.ts`).

---

## Day 1: Schemas, Slug & Owner-Scoped Core

### T1 — Schemas & Error Codes (FR-1, FR-2)

**Files:** Modify `backend/app/api/errors.py`; create `backend/app/schemas/event.py`; test in `backend/tests/test_errors.py`, `backend/tests/test_event_schemas.py`.
**Interfaces:**
- Consumes: existing `DomainError`, `RequestValidationError`.
- Produces: `EventCreate`, `EventUpdate`, `EventOut`, `EventSummary`, `AttendeeOut`, `ResendOut`; status mappings.

- [ ] Write failing tests for new status mappings (including `validation_error` → `422`) and schema validation.
- [ ] Observe FAIL.
- [ ] Implement schemas and `STATUS_BY_CODE` additions.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_errors.py tests/test_event_schemas.py` → PASS.

### T2 — Pure Slug Generator (FR-3)

**Files:** Create `backend/app/core/slug.py`; test in `backend/tests/test_slug.py`.
**Interfaces:**
- Produces: `generate_slug(rng: Random, length: int = 8) -> str`.

- [ ] Write failing tests: length 8, base62 alphabet, deterministic with seeded RNG.
- [ ] Observe FAIL.
- [ ] Implement pure generator.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_slug.py` → PASS.

### T3 — Owner-Scoped Repository & Service Core (FR-4, FR-5)

**Files:** Create `backend/app/repositories/events.py`, `backend/app/services/events.py`; test in `backend/tests/test_events_repository.py`, `backend/tests/test_events_service.py`.
**Interfaces:**
- Consumes: `Organizer`, `Event`, `Registration`, `get_owned_event`, `generate_slug`.
- Produces: `create_event`, `list_events`, `get_event`.

- [ ] Write failing owner-filter, create, list, and slug-collision retry tests.
- [ ] Observe FAIL.
- [ ] Implement repository/service functions.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_events_repository.py tests/test_events_service.py` → PASS.

### T4 — Create/List/Get API (FR-6)

**Files:** Create `backend/app/api/events.py`; modify `backend/app/main.py`; test in `backend/tests/test_events_api.py`.
**Interfaces:**
- Consumes: `get_current_organizer`, service functions, schemas.
- Produces: `POST /api/events`, `GET /api/events`, `GET /api/events/{event_id}`.

- [ ] Write failing API tests for `201`, owner list, `200`, masked `404`.
- [ ] Observe FAIL.
- [ ] Implement router and mount under `/api`.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_events_api.py` → PASS.

**Day 1 Definition of Done:** create/list/get pass; ownership masked; no commits.

---

## Day 2: Rules, Status, Attendees & Resend

### T5 — Update & Capacity Rule (FR-5, FR-6)

**Files:** Modify service, router, schemas; test in `test_events_service.py`, `test_events_api.py`.
**Interfaces:**
- Produces: `PATCH /api/events/{event_id}` → `200 EventOut`; partial schedule validated against the persisted row.

- [ ] Write failing tests for partial update, merged schedule validation (`starts_at` or `ends_at` sent alone), and `409 capacity_below_registration_count`.
- [ ] Observe FAIL.
- [ ] Implement merged schedule validation using `STATUS_BY_CODE["validation_error"] = 422`, plus the capacity count query.
- [ ] Run targeted pytest → PASS.

### T6 — Idempotent Open/Close (FR-6)

**Files:** Modify service and router; test in `test_events_api.py`.
**Interfaces:**
- Produces: `POST /api/events/{id}/open`, `POST /api/events/{id}/close`.

- [ ] Write failing tests for state change and repeated calls.
- [ ] Observe FAIL.
- [ ] Implement idempotent status setters.
- [ ] Run targeted pytest → PASS.

### T7 — Attendee List & Resend (FR-7)

**Files:** Create `backend/app/core/email.py`; modify `backend/app/core/config.py`, service/repository/router; test in `test_settings.py`, `test_events_api.py`, `test_email_fallback.py`.
**Interfaces:**
- Consumes: `Settings.resend_api_key`, `Settings.resend_from` (optional; constitution §8, already in `backend/.env.example`).
- Produces: `GET /api/events/{id}/registrations`, `POST /api/events/{id}/registrations/{rid}/resend`, `send_ticket_email`.

- [ ] Write failing tests for owner-scoped attendee list, masked registration 404, resend status, console fallback, and `Settings` reading both Resend fields.
- [ ] Observe FAIL.
- [ ] Add optional `resend_api_key` / `resend_from` to `Settings`; implement `email.py` through `get_settings()` (no raw `os.environ`), plus the registration-scoped endpoints.
- [ ] Run `.venv\Scripts\python -m pytest` → PASS.

**Day 2 Definition of Done:** all backend endpoints pass with failure mapping; no live email; no commits.

---

## Day 3: Frontend Integration

> **Test environment note (T9/T10):** `frontend/vite.config.ts` sets `environment: 'node'`. Continue the repo's `renderToString` + `MemoryRouter`/`AuthContext.Provider` + exported async helper pattern from `hero.test.ts`; do not add `jsdom` or `@testing-library/react`.

### T8 — Typed API Wrappers (FR-8)

**Files:** Create `frontend/src/api/events.ts`, `frontend/src/api/events.test.ts`.
**Interfaces:**
- Produces: `createEvent`, `listEvents`, `getEvent`, `updateEvent`, `setEventStatus`, `listAttendees`, `resendTicket`.

- [ ] Write failing tests for Bearer injection, payloads, and error propagation.
- [ ] Observe FAIL.
- [ ] Implement wrappers using `apiFetch`; no `any`.
- [ ] Run `npm.cmd run test` → PASS.

### T9 — Create Event Page (FR-8)

**Files:** Create `frontend/src/routes/CreateEventPage.tsx`, `CreateEventPage.test.tsx`; modify `App.tsx`, `routes.test.ts`.
**Interfaces:**
- Produces: `/events/new` protected route with `EventCreate` form.

- [ ] Write failing tests for validation, submit payload, success redirect, API error display.
- [ ] Observe FAIL.
- [ ] Implement form and route replacement.
- [ ] Use `renderToString` + exported async helpers (node env); no new devDependencies.
- [ ] Run `npm.cmd run test` → PASS.

### T10 — Dashboard Actions & Attendees UI (FR-9, FR-10)

**Files:** Modify `DashboardPage.tsx`, `dashboard.test.ts`; create `EventAttendeesPage.tsx`, `EventAttendeesPage.test.tsx`; modify `App.tsx`, `routes.test.ts`.
**Interfaces:**
- Produces: `/events/:eventId/attendees`, Open/Close buttons, attendee resend flow.

- [ ] Write failing tests for removed 404 fallback, Open/Close calls, attendee rows, resend status update.
- [ ] Observe FAIL.
- [ ] Implement UI changes.
- [ ] Use `renderToString` + exported async helpers (node env); no new devDependencies.
- [ ] Run `npm.cmd run test`, `npm.cmd run lint`, `npm.cmd run build` → PASS.

**Day 3 Definition of Done:** all checks green; README and `.env.example` unchanged (Resend vars already documented); no commits.
