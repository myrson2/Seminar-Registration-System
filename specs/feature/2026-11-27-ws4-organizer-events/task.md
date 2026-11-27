# Day 1 Execution Brief: Schemas, Slug & Owner-Scoped Core

**Feature Folder:** `specs/feature/2026-11-27-ws4-organizer-events/`
**Assignee:** agentic worker · **Role:** Backend implementation, test-first
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [specification](./specification.md) · [plan](./plan.md) · [implementation](./implementation.md)

**Lead Architect's Note:** Do not add a migration, do not trust client-supplied organizer identity, and do not commit. Cross-owner access is masked `404`, not `403`.

## Task T1 — Schemas & Error Codes (FR-1, FR-2)

**Objective:** Define typed boundaries and register new error codes.
**Invariants:** S12, D10, D4, §5 status codes.
**Files:** Modify `backend/app/api/errors.py`; create `backend/app/schemas/event.py`; test in `backend/tests/test_errors.py`, `backend/tests/test_event_schemas.py`.

**Edge cases to cover:**
- [ ] `capacity=0` and negative capacity → `422 validation_error`.
- [ ] `starts_at == ends_at` and `starts_at > ends_at` → `422 validation_error`.
- [ ] Timezone-aware datetime string → `422 validation_error`.
- [ ] New `DomainError` codes map to `404`, `409`, and `500` exactly.

**Step-by-step execution plan:**
- [ ] Write failing tests.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_errors.py tests/test_event_schemas.py` → observe FAIL.
- [ ] Implement schemas and status mappings.
- [ ] Re-run → PASS.

## Task T2 — Pure Slug Generator (FR-3)

**Objective:** Generate deterministic 8-character base62 slugs.
**Invariants:** D3 (unique slug), D11, Axiom 8.
**Files:** Create `backend/app/core/slug.py`; test in `backend/tests/test_slug.py`.

**Edge cases to cover:**
- [ ] Length is exactly 8.
- [ ] Every character is in `A-Za-z0-9`.
- [ ] Seeded RNG produces the same value twice.
- [ ] No punctuation, PII, or sequential IDs.

**Step-by-step execution plan:**
- [ ] Write failing tests.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_slug.py` → FAIL.
- [ ] Implement pure `generate_slug(rng, length=8)`.
- [ ] Re-run → PASS.

## Task T3 — Owner-Scoped Repository & Service Core (FR-4, FR-5)

**Objective:** Create/list/get events with owner filtering in SQL.
**Invariants:** S5, Axiom 2, Axiom 6, D2.
**Files:** Create `backend/app/repositories/events.py`, `backend/app/services/events.py`; test in `backend/tests/test_events_repository.py`, `backend/tests/test_events_service.py`.

**Edge cases to cover:**
- [ ] Organizer A cannot fetch organizer B's event; both missing and non-owned return `event_not_found`.
- [ ] `GET /api/events` list contains only current organizer rows, sorted by `starts_at` then `id`.
- [ ] Slug collision on first generated value retries and succeeds on second.
- [ ] Ten collisions raise `slug_generation_failed`.

**Step-by-step execution plan:**
- [ ] Write failing tests.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_events_repository.py tests/test_events_service.py` → FAIL.
- [ ] Implement owner-scoped repository and service.
- [ ] Re-run → PASS.

## Task T4 — Create/List/Get API (FR-6)

**Objective:** Mount the first three event endpoints.
**Invariants:** S2, S3, S5, §5 status codes.
**Files:** Create `backend/app/api/events.py`; modify `backend/app/main.py`; test in `backend/tests/test_events_api.py`.

**Edge cases to cover:**
- [ ] `POST /api/events` → `201 EventOut` with `slug` and `registered_count=0`.
- [ ] `GET /api/events` → `200 EventSummary[]`.
- [ ] `GET /api/events/{id}` → `200 EventOut`.
- [ ] Cross-owner and missing ID both → `404 event_not_found`.
- [ ] No organizer ID accepted from query or body.

**Step-by-step execution plan:**
- [ ] Write failing API tests.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_events_api.py` → FAIL.
- [ ] Implement router and mount under `/api`.
- [ ] Re-run → PASS.

## Day 1 Definition of Done

- [ ] All four tasks are red → green in order.
- [ ] Targeted pytest suite passes.
- [ ] No schema change, no secrets, no live external calls.
- [ ] Working tree contains no task commit.
