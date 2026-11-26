# Day 2 Execution Brief: Alembic Migration & Test Database Fixtures

**Feature Folder:** `specs/feature/2026-11-27-ws2-data-layer/`
**Assignee:** Developer / Agentic Worker
**Role:** Database & Backend Engineer
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [specification](./specification.md) · [plan](./plan.md) · [implementation](./implementation.md)

## Lead Architect's Note

Today completes the Data Layer feature (WS2). You will connect the declarative models from Day 1 to Alembic, author the initial versioned schema migration (`001_initial_schema.py`), and establish guarded integration test fixtures (`db_fixtures.py`) that strictly adhere to `assert_test_database_url` (or an in-memory SQLite fallback with foreign keys and check constraints enabled when MySQL is not active).

## Task 3 — Alembic Initial Schema Revision (T3)

**Objective:** Versioned migration script for `organizers`, `events`, and `registrations` tables.
**Invariants:** D1, D2, D3, D4, D7, S4.
**Files:**
- Modify: `backend/migrations/env.py` (import `app.models` so `Base.metadata` registers tables).
- Create: `backend/migrations/versions/001_initial_schema.py`.
- Create: `backend/tests/test_migrations.py`.
- Modify: `backend/tests/test_alembic_config.py` (update head check from 0 to 1).

**Edge cases to cover:**
- [x] `migrations/env.py` has `from app import models` or imports `Organizer`, `Event`, `Registration`.
- [x] Migration creates all three tables with matching column types, foreign keys (`ondelete`), checks, and unique indexes.
- [x] Downgrade cleanly drops tables in reverse order (`registrations`, `events`, `organizers`).
- [x] Exactly 1 head revision exists (`alembic heads` reports `001_initial_schema`).

## Task 4 — Guarded Test Database Fixtures & Integration Tests (T4)

**Objective:** Integration test fixtures for testing database constraints against live sessions.
**Invariants:** Axiom 3 (relational integrity), D2, D3, D4, D7.
**Files:**
- Create: `backend/tests/support/db_fixtures.py` (exports `test_engine`, `db_session`).
- Create: `backend/tests/test_db_integration.py`.

**Edge cases to cover:**
- [x] If `TEST_DATABASE_URL` is set, `assert_test_database_url` is called before connecting.
- [x] Integration test: Inserting a duplicate registration with the same `(event_id, email)` raises `IntegrityError`.
- [x] Integration test: Inserting an event with `capacity <= 0` raises `IntegrityError` (via CheckConstraint).
- [x] Integration test: Deleting an event cascades and deletes all associated registrations (`ondelete="CASCADE"`).
- [x] Integration test: Inserting a registration with invalid `email_status` raises `IntegrityError`.

## Day 2 Definition of Done

- [x] `001_initial_schema.py` generated and verified.
- [x] `alembic heads` reports 1 revision.
- [x] All tests in `backend/tests/` (including `test_migrations.py` and `test_db_integration.py`) pass 100%.
- [x] Clean git state (no commits made).
