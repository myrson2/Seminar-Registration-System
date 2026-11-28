# Day 1 Execution Brief: Owner-Scoped Atomic Check-in

**Feature Folder:** `specs/feature/2026-11-28-ws7-check-in/`
**Assignee:** agentic worker · **Role:** Backend + frontend implementation, test-first
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [specification](./specification.md) · [plan](./plan.md) · [implementation](./implementation.md)

**Lead Architect's Note:** `checked_in_at` already exists; do not create a migration. Ownership is checked before token lookup. The only write is the D6 conditional update. `invalid_token` stays Firebase-only. No `qr_token` in responses, UI state, or logs. No commits.

## Task T1 — Schemas & Error Mapping (FR-1, FR-2)

**Objective:** Define the exact check-in contract and status mapping.
**Architectural Invariants:** S8 canonical UUID4; §5 error envelope; D7 no migration.
**Files:** Create `backend/app/schemas/check_in.py`; modify `backend/app/api/errors.py`; test in `backend/tests/test_check_in_schemas.py`, `backend/tests/test_errors.py`.

**Specification & Interfaces:**
- Consumes: `token: str`, `DomainError`.
- Produces: `CheckInRequest`, `CheckInAttendee`, `CheckInResult`, `STATUS_BY_CODE` entries.

**Edge cases to cover:**
- [ ] Canonical lowercase UUID4 accepted.
- [ ] Uppercase, UUIDv1, blank, whitespace-padded, traversal string, and extra field rejected.
- [ ] Result payload contains `result`, `checked_in_at`, `attendee` and no `qr_token`.
- [ ] `wrong_event` → 409; `not_found` → 404; `invalid_token` remains 401.

**Step-by-step execution plan:**
- [ ] Write failing tests.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_check_in_schemas.py tests/test_errors.py` → FAIL.
- [ ] Implement validators and error mappings.
- [ ] Re-run → PASS.

## Task T2 — Repository & Service (FR-3, FR-4)

**Objective:** Implement the atomic one-time claim and result matrix.
**Architectural Invariants:** Axiom 4, S5, S7, D6, D10; no `Session.begin()`.
**Files:** Create `backend/app/repositories/check_in.py`, `backend/app/services/check_in.py`; test in `backend/tests/test_check_in_repository.py`, `backend/tests/test_check_in_service.py`.

**Specification & Interfaces:**
- `get_registration_by_token(db, token) -> Registration | None`
- `claim_check_in(db, registration_id, checked_in_at) -> tuple[bool, datetime]`
- `check_in_attendee(db, event_id, organizer_id, token, now: datetime | None = None) -> CheckInResult`

**Edge cases to cover:**
- [ ] First claim sets `checked_in_at` to injected `now` normalized with `.replace(microsecond=0)` (matching MySQL 8 `DATETIME`).
- [ ] Timezone-aware `now` raises `ValueError`.
- [ ] Repeat claim returns stored timestamp unchanged.
- [ ] Closed event still permits attendee check-in.
- [ ] Pre-commit scalar extraction prevents post-commit or post-rollback lazy-load `SELECT`.
- [ ] Row-count-zero race reads winner timestamp and returns `already_checked_in`.
- [ ] Wrong event → `wrong_event`; unknown token → `not_found`; non-owned event → `event_not_found`.
- [ ] DB failure during claim triggers rollback and raises exception.
- [ ] No unconditional UPDATE and no QR token in returned result.

**Step-by-step execution plan:**
- [ ] Write failing tests.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_check_in_repository.py tests/test_check_in_service.py` → FAIL.
- [ ] Implement lookup, conditional claim with `try / commit / except / rollback`, and service ordering.
- [ ] Re-run → PASS.

## Task T3 — API Route (FR-5)

**Objective:** Expose the protected `POST /api/events/{event_id}/check-in` endpoint.
**Architectural Invariants:** S1/S2/S3 auth; S5 ownership; routers contain no SQL/business rules.
**Files:** Modify `backend/app/api/events.py`; test in `backend/tests/test_check_in_api.py`.

**Specification & Interfaces:**
- Consumes: `event_id`, `CheckInRequest`, `get_current_organizer`, `get_db`.
- Produces: `200 CheckInResult`.

**Edge cases to cover:**
- [ ] First scan → `checked_in`; repeat → `already_checked_in`.
- [ ] Missing auth → `401`; non-owned event → `404 event_not_found`.
- [ ] Unknown token → `404 not_found`; wrong event → `409 wrong_event`; malformed → `422 validation_error`.
- [ ] Response JSON has no `qr_token`.

**Step-by-step execution plan:**
- [ ] Write failing tests with dependency overrides for organizer/db.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_check_in_api.py` → FAIL.
- [ ] Add route delegating to the service.
- [ ] Re-run → PASS.

## Task T4 — Frontend API, Page & Routing (FR-6, FR-7)

**Objective:** Give organizers a protected token-entry check-in page.
**Architectural Invariants:** S1 organizer-only; S4 no token persistence; S8 no PII in QR payload; no `qr_token` rendering.
**Files:** Modify `frontend/src/api/events.ts`, `frontend/src/App.tsx`, `frontend/src/routes/index.ts`, `frontend/src/routes/DashboardPage.tsx`, `frontend/src/index.css`, `frontend/src/routes/routes.test.ts`, `frontend/src/routes/dashboard.test.ts`; create `frontend/src/routes/CheckInPage.tsx`, `frontend/src/routes/CheckInPage.test.tsx`; test in `frontend/src/api/events.test.ts`.

**Specification & Interfaces:**
- `checkInAttendee(token, eventId, qrToken) -> Promise<CheckInResult>`
- `loadCheckInEvent({ token, eventId, getEventFn, setEvent, setError, setLoading, logout, navigate }) -> Promise<void>`
- `handleCheckInAction({ token, eventId, qrToken, checkInFn, setResultState, setErrorState, clearInputState }) -> Promise<void>`

**Edge cases to cover:**
- [ ] API request URL `/api/events/{eventId}/check-in`, POST, Bearer header, `{token}` body.
- [ ] Mount-time `loadCheckInEvent` loads event title header, maps `404` to `"Event not found"`, and handles `401` with logout + `/login` redirect.
- [ ] Scanner input is trimmed before submit; raw server endpoint strictly validates.
- [ ] Input field is cleared on check-in completion so token is never held in state.
- [ ] Success and repeat results render without `qr_token`.
- [ ] Error mapping: `wrong_event` → `"This ticket belongs to a different event"`, `not_found` → `"Ticket not found"`, `validation_error` or blank/invalid token → `"Invalid QR token"`, `event_not_found` → `"Event not found"`, and auth errors → `"Authentication required. Please sign in again."`.
- [ ] Missing token or invalid event ID prevents the request.
- [ ] `/events/:eventId/check-in` is protected and dashboard event cards link to it.
- [ ] Route registry expands from 6 to 7 routes (`ROUTES.CHECK_IN`) and `routes.test.ts` passes.

**Step-by-step execution plan:**
- [ ] Write failing API, page, route, and dashboard tests.
- [ ] Run `npm.cmd --prefix frontend run test` → FAIL.
- [ ] Implement API function, `loadCheckInEvent` and `handleCheckInAction` seams, page, protected route, route registry, dashboard link, CSS.
- [ ] Re-run `npm.cmd --prefix frontend run test` → PASS.

## Task T5 — Full Verification & Docs (FR-8)

**Objective:** Prove correctness and update onboarding docs.
**Architectural Invariants:** Axiom 8; D7; no secrets; no commits.
**Files:** Modify `README.md`; review all touched files.

**Edge cases to cover:**
- [ ] No new migration; Alembic head remains `001`.
- [ ] Backend, frontend test, lint, and build all pass.
- [ ] README route table includes check-in; feature-suite table includes WS7.
- [ ] `git status` shows no commit action from the task.

**Step-by-step execution plan:**
- [ ] Run `.venv\Scripts\python -m pytest` → PASS.
- [ ] Run `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run lint`, `npm.cmd --prefix frontend run build` → PASS.
- [ ] Update README tables.
- [ ] Update `specs/context.md` only after implementation is complete.

## Day 1 Definition of Done

- [ ] All five tasks are red → green in order.
- [ ] Owner-scoped atomic check-in returns the full result matrix.
- [ ] Backend and frontend checks pass; no migration, no secrets, no commits.
