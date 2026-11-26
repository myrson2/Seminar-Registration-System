# Day 1 Execution Brief: WS2 Data Layer Models

**Feature Folder:** `specs/feature/2026-11-27-ws2-data-layer/`
**Assignee:** Developer / Agentic Worker
**Role:** Backend / Database Engineer
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [specification](./specification.md) · [plan](./plan.md) · [implementation](./implementation.md)

## Lead Architect's Note

Today you establish the schema models that form the single source of truth for the entire Seminar Registration System. Adhere strictly to Constitution D1–D4: constraints must live in the database definitions. Write failing metadata tests first, then implement each model cleanly.

## Task 1 — Model Definitions & Columns

**Objective:** Define `Organizer`, `Event`, and `Registration` in `app/models/`.
**Invariants:** D1, D2, D3, D4, D9, D10.
**Files:**
- Create: `backend/app/models/__init__.py`
- Create: `backend/app/models/organizer.py`
- Create: `backend/app/models/event.py`
- Create: `backend/app/models/registration.py`
- Test: `backend/tests/test_models.py`

**Edge cases to cover:**
- [ ] Model table names are `"organizers"`, `"events"`, `"registrations"`.
- [ ] Nullability matches spec: `organizers.firebase_uid` not null, `events.description` nullable, `registrations.checked_in_at` nullable.
- [ ] Datetime fields use naive local DATETIME (no timezone).

## Task 2 — Constraints & Cascades

**Objective:** Define foreign keys, unique constraints, and check constraints.
**Files:**
- Modify: `backend/app/models/event.py`
- Modify: `backend/app/models/registration.py`
- Modify: `backend/tests/test_models.py`

**Edge cases to cover:**
- [ ] `events.capacity > 0` CheckConstraint defined.
- [ ] `(event_id, email)` UniqueConstraint defined on `registrations`.
- [ ] `registrations.qr_token` unique index defined.
- [ ] `events.organizer_id -> organizers.id` with `ondelete="RESTRICT"`.
- [ ] `registrations.event_id -> events.id` with `ondelete="CASCADE"`.

## Day 1 Definition of Done

- [ ] All model definitions and constraints exist in metadata.
- [ ] `backend/tests/test_models.py` passes 100%.
- [ ] Zero database connections attempted during model unit tests.
