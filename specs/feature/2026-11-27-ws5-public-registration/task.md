# Day 1 Execution Brief: Public Read & Transactional Registration

**Feature Folder:** `specs/feature/2026-11-27-ws5-public-registration/`
**Assignee:** agentic worker · **Role:** Backend implementation, test-first
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [specification](./specification.md) · [plan](./plan.md) · [implementation](./implementation.md)

**Lead Architect's Note:** Attendees never authenticate. Services contain no SQL and never call `Session.begin()` on autobegun sessions; repositories own all SQLAlchemy statements. Do not return or log a QR token, do not add a migration or dependency, and do not commit. Event rows are resolved only by the path slug with exact Python equality.

## Task T1 — Schemas, Error Codes & Normalization (FR-1, FR-2, FR-3)

**Objective:** Define anonymous request/response boundaries and normalization.
**Invariants:** S12, §5 status codes, D10 (no timezone work).
**Files:** Modify `backend/app/api/errors.py`; create `backend/app/schemas/registration.py`, `backend/app/core/validation.py`; test in `backend/tests/test_errors.py`, `backend/tests/test_validation.py`.

**Edge cases to cover:**
- [ ] `event_closed`, `event_full`, `already_registered` map to `409`; `internal_error` maps to `500`.
- [ ] Email `"  Jane@Example.com  "` normalizes to `"jane@example.com"`.
- [ ] Name/contact are trimmed to non-empty values; organization is trimmed and blank becomes `None`.
- [ ] Whitespace-only `full_name`, `email`, or `contact_number` → `422 validation_error`.
- [ ] `organizer_id`, `qr_token`, and unknown fields → `422 validation_error` via `extra="forbid"`.
- [ ] `full_name`/`email`/`organization` longer than 255 and `contact_number` longer than 64 → `422 validation_error`.
- [ ] Slug `"K7f2q9ab"` is **not** lowercased; only whitespace is stripped; blank slug → `422 validation_error`.
- [ ] Service path never re-instantiates `RegistrationCreate`.

**Step-by-step execution plan:**
- [ ] Write failing tests.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_errors.py tests/test_validation.py` → FAIL.
- [ ] Implement schemas, mappings, Pydantic `mode="before"` normalization, and pure slug normalization.
- [ ] Re-run → PASS.

## Task T2 — Public Repository & Event Lookup (FR-4, FR-6)

**Objective:** Expose an anonymous, minimal public event payload with repository-owned SQL.
**Invariants:** S1, S3, S4, Axiom 6 (least data exposure), D11 exact-case slug.
**Files:** Create `backend/app/repositories/public.py`, `backend/app/api/public.py`; modify `backend/app/main.py`; test in `backend/tests/test_public_repository.py`, `backend/tests/test_public_api.py`.

**Edge cases to cover:**
- [ ] `GET /api/public/events/k7f2q9ab` → `200` with only public fields.
- [ ] Response has no `id`, `organizer_id`, attendee rows, or `qr_token`.
- [ ] Missing slug and mixed-case mismatch both → `404 event_not_found`.
- [ ] No `Authorization` header required or used.
- [ ] Compiled MySQL SQL for `lock_event_for_registration` contains `FOR UPDATE`.
- [ ] SQLAlchemy queries appear only in `repositories/public.py`, not in service or router.

**Step-by-step execution plan:**
- [ ] Write failing tests.
- [ ] Run targeted pytest → FAIL.
- [ ] Implement repository queries with exact Python slug equality and mount router at `/api/public`.
- [ ] Re-run → PASS.

## Task T3 — Transactional Registration Service & API (FR-5, FR-6)

**Objective:** Accept registrations atomically with explicit failure codes.
**Invariants:** D5, D3, S6, S8, D9, autobegin compatibility.
**Files:** Create `backend/app/services/registration.py`; modify public router; test in `backend/tests/test_registration_service.py`, `backend/tests/test_public_api.py`.

**Edge cases to cover:**
- [ ] Valid submit → `201` with `email_status=pending` and no QR token.
- [ ] Duplicate email → `409 already_registered`; body and logs contain no QR.
- [ ] Closed event → `409 event_closed`.
- [ ] Full event → `409 event_full`.
- [ ] Unique-constraint race → `409 already_registered`; QR-token collision → `500 internal_error`.
- [ ] Service never calls `Session.begin()`; it commits, refreshes, and rolls back on errors.
- [ ] `RegistrationReceipt.event_title` comes from the locked event, not a `Registration` column.
- [ ] Two final-capacity submissions yield one `201` and one `409 event_full` only on guarded MySQL; SQLite uses compiled-SQL assertion plus serial checks.

**Step-by-step execution plan:**
- [ ] Write failing tests.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_registration_service.py tests/test_public_api.py` → FAIL.
- [ ] Implement autobegin-safe transaction boundary, savepoint insert, ordered checks, repository delegation, and receipt assembly.
- [ ] Re-run → PASS.

## Day 1 Definition of Done

- [ ] All three tasks are red → green in order.
- [ ] Full targeted pytest suite passes.
- [ ] No schema change, no new dependency, no SQL in services, no QR disclosure, no commits.
