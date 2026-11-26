# WS2 Data Layer — Implementation Plan (2 days × 3h, hard cap 4h/day)

> **For agentic workers:** execute one task at a time, in order. Each step is a red → green vertical slice: one failing test, minimal code to pass, next test. Do not commit; the owner commits on a feature branch.

**Goal:** Deliver complete SQLAlchemy models, constraints, Alembic initial migration, and model tests.
**Architecture:** `backend/app/models/` (`organizer.py`, `event.py`, `registration.py`) -> `backend/app/db/base.py`; Alembic migrations in `backend/migrations/versions/`.
**Tech Stack:** Python 3.14 · SQLAlchemy 2.1.9 · Alembic 1.20.1 · PyMySQL 1.2.4 · pytest 9.2.0.
**Spec:** [specs/feature/2026-11-27-ws2-data-layer/](./specification.md)

## Schedule

| Day | Focus Area | Tasks Included | Est. Time | Deliverable |
|---|---|---|---|---|
| 1 | Models & Metadata | T1 Models definitions · T2 Model constraints & relationship tests | 3h | All 3 models defined, unit tests passing |
| 2 | Migration & Integration | T3 Alembic initial migration · T4 Migration verification & DB fixture integration | 3h | Initial migration generated & validated, test fixtures |

## Global Constraints

- Constitution: Axiom 1, Axiom 3, D1, D2, D3, D4, D7, D9, D10.
- Command runner: Backend commands via `.venv\Scripts\python -m …`.
- No application-level `create_all()` calls outside of guarded test fixtures.
- Tasks do not commit to git.

---

## Day 1: Models & Constraints

### T1 — Model Definitions

**Files:** Create `backend/app/models/__init__.py`, `backend/app/models/organizer.py`, `backend/app/models/event.py`, `backend/app/models/registration.py`.
**Interfaces:**
- Produces: `Organizer`, `Event`, `Registration` models mapped to `Base`.

- [ ] Write failing test in `backend/tests/test_models.py` asserting table names and columns exist on `Organizer`, `Event`, `Registration`.
- [ ] Observe failure.
- [ ] Implement `Organizer` model (FR-2).
- [ ] Implement `Event` model (FR-3).
- [ ] Implement `Registration` model (FR-4).
- [ ] Re-export in `backend/app/models/__init__.py`.
- [ ] Run pytest -> PASS.

### T2 — Constraints & Relationship Mapping

**Files:** Modify `backend/app/models/event.py`, `backend/app/models/registration.py`. Modify `backend/tests/test_models.py`.
**Interfaces:**
- Produces: Relationships `organizer.events`, `event.registrations`, cascades, and unique/check constraints.

- [ ] Write failing test asserting:
  - `Event.capacity` has CheckConstraint `capacity > 0`.
  - `Registration` has UniqueConstraint `(event_id, email)`.
  - `Registration.qr_token` has unique index.
  - Foreign key cascades: deleting an event cascades registrations.
- [ ] Observe failure.
- [ ] Implement constraint definitions and relationship cascade options (`cascade="all, delete-orphan"`).
- [ ] Run pytest -> PASS.

---

## Day 2: Alembic Initial Migration & DB Fixtures

### T3 — Alembic Initial Schema Revision

**Files:** Modify `backend/migrations/env.py`. Create `backend/migrations/versions/001_initial_schema.py`. Test in `backend/tests/test_migrations.py`.
**Interfaces:**
- Produces: Versioned migration file for creating `organizers`, `events`, and `registrations` tables.

- [ ] In `backend/migrations/env.py`, import `app.models` so `Base.metadata` contains all tables.
- [ ] Generate initial revision via `.venv\Scripts\python -m alembic revision --autogenerate -m "initial_schema"` (or authored script).
- [ ] Write test verifying `ScriptDirectory` has exactly 1 head and migration script defines upgrade and downgrade.
- [ ] Run pytest -> PASS.

### T4 — Guarded Test Database Fixtures

**Files:** Create `backend/tests/support/db_fixtures.py`. Create `backend/tests/test_db_integration.py`.
**Interfaces:**
- Produces: `db_session` fixture that creates test tables on a guarded SQLite/MySQL test engine and rolls back or cleans up after each test.

- [ ] Write integration test verifying unique constraint on `(event_id, email)` raises IntegrityError upon duplicate insertion.
- [ ] Write integration test verifying CheckConstraint on `capacity > 0` raises IntegrityError on zero or negative capacity.
- [ ] Write integration test verifying deleting an Event deletes its Registrations.
- [ ] Run pytest -> PASS.
