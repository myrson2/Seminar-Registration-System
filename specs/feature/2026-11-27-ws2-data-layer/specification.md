# WS2 Data Layer — Specification

**Feature folder:** `specs/feature/2026-11-27-ws2-data-layer/`
**Milestone:** M1 — Workstream WS2 (Data Layer)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Context & Motivation

WS1 Foundation established the FastAPI backend skeleton, configuration, error envelope, and zero-revision Alembic setup.
Per [specs/roadmap.md](../../roadmap.md) (WS2), the next required capability is the persistent relational foundation. [specs/constitution.md](../../constitution.md) mandates that MySQL is the single source of truth (Axiom 1) and relational integrity must be enforced by schema constraints, not merely application code (Axiom 3).

WS2 provides the complete SQLAlchemy 2.0 models for `organizers`, `events`, and `registrations`, along with the initial Alembic migration revision, schema indexes, foreign key cascade behaviors, and integration test fixtures guarded by `assert_test_database_url`.

## 2. Approaches Considered & Decision

| Approach | Summary | Verdict |
|---|---|---|
| **A. Strict Relational Schema + Alembic Initial Revision** | Explicit SQLAlchemy declarative models with column constraints (`CheckConstraint`, `UniqueConstraint`, `ForeignKey(ondelete="CASCADE")`, `Index`), Alembic migration revision generating DDL for MySQL 8 InnoDB `utf8mb4`. | **SELECTED** — Directly fulfills Constitution D1–D4, D7, D9, D10. |
| B. Application-level constraints without DB constraints | Normal columns with validation handled entirely in Pydantic/Python. | Rejected — Violates Constitution Axiom 3 ("Relational integrity is enforced by the schema... not only by application code"). |
| C. Dynamic schema creation via `Base.metadata.create_all()` in production code | Skip Alembic for initial setup. | Rejected — Explicitly forbidden by Constitution D7 ("Alembic is the only schema-change mechanism. `create_all` is forbidden in deployed environments"). |

## 3. Goals, Non-goals, Anti-goals

**Goals:**
- Define SQLAlchemy models in `backend/app/models/`: `Organizer`, `Event`, `Registration`.
- Enforce all database invariants:
  - Table `organizers`: `id`, `firebase_uid` (unique, indexed), `email` (unique, indexed), `created_at`, `updated_at`.
  - Table `events`: `id`, `organizer_id` (FK -> `organizers.id`), `slug` (unique, indexed, 8 chars), `title`, `description`, `location`, `starts_at`, `ends_at`, `capacity` (`CHECK (capacity > 0)`), `status` (`open` | `closed`), `created_at`, `updated_at`.
  - Table `registrations`: `id`, `event_id` (FK -> `events.id` ON DELETE CASCADE), `full_name`, `email`, `organization`, `contact_number`, `qr_token` (unique, indexed, UUID4 string), `email_status` (`pending` | `sent` | `failed` | `skipped`), `registered_at`, `checked_in_at` (nullable), `created_at`, `updated_at`. Unique constraint on `(event_id, email)`.
- Generate the initial Alembic migration revision (`versions/001_initial_schema.py`) and verify upgrade/downgrade.
- Create reusable test fixtures in `backend/tests/support/db_fixtures.py` that use `assert_test_database_url` and provide clean, transactional test databases for unit/integration testing.

**Non-goals (deferred to subsequent workstreams):**
- Auth token verification (`get_current_organizer` belongs to WS3).
- Event CRUD router endpoints (WS4).
- Public registration endpoints and transaction row locks (WS5).
- QR code image generation and Resend email delivery (WS6).
- Check-in endpoints (WS7).

**Anti-goals:**
- Calling `Base.metadata.create_all()` inside application runtime (`app/main.py`).
- Storing Firebase tokens, passwords, or secret keys in any model or database column (S4).
- Timezone conversions in database timestamps (D10 mandates local naive `DATETIME` for M1).

## 4. User Stories

- **US-1** GIVEN a fresh MySQL database, WHEN the developer runs `.venv\Scripts\python -m alembic upgrade head`, THEN all three tables (`organizers`, `events`, `registrations`) are created with exact foreign keys, checks, and unique indexes without errors.
- **US-2** GIVEN an event, WHEN an attendee registers with the same email twice for that event, THEN the database enforces uniqueness on `(event_id, email)` and rejects the second insert.
- **US-3** GIVEN an event with existing registrations, WHEN the event is deleted, THEN all associated registration records are automatically cascaded and removed (`ON DELETE CASCADE`).
- **US-4** GIVEN an event record, WHEN an organizer attempts to set capacity <= 0, THEN the database rejects the insert or update via `CHECK (capacity > 0)`.
- **US-5** GIVEN integration tests needing a clean database, WHEN tests run against `TEST_DATABASE_URL`, THEN tables are isolated, verified by the test database guard, and cleanly rolled back or cleaned up between tests.

## 5. Functional Requirements

- **FR-1 Models Package.** Models defined in `app/models/` (`organizer.py`, `event.py`, `registration.py`) inheriting from `app.db.base.Base`. Re-exported in `app/models/__init__.py`.
- **FR-2 Organizer Model.**
  - `id`: Integer, primary key, autoincrement.
  - `firebase_uid`: String(128), nullable=False, unique=True, index=True.
  - `email`: String(255), nullable=False, unique=True, index=True.
  - `created_at`: DateTime, nullable=False, server_default=func.now().
  - `updated_at`: DateTime, nullable=False, server_default=func.now(), onupdate=func.now().
  - Relationship to `Event` (`cascade="all, delete-orphan"`).
- **FR-3 Event Model.**
  - `id`: Integer, primary key, autoincrement.
  - `organizer_id`: Integer, ForeignKey("organizers.id", ondelete="RESTRICT"), nullable=False, index=True.
  - `slug`: String(16), nullable=False, unique=True, index=True.
  - `title`: String(255), nullable=False.
  - `description`: Text, nullable=True.
  - `location`: String(255), nullable=False.
  - `starts_at`: DateTime, nullable=False.
  - `ends_at`: DateTime, nullable=False.
  - `capacity`: Integer, nullable=False.
  - `status`: String(16), nullable=False, default="open" (`CHECK (status IN ('open', 'closed'))`).
  - `created_at`: DateTime, nullable=False, server_default=func.now().
  - `updated_at`: DateTime, nullable=False, server_default=func.now(), onupdate=func.now().
  - Table constraint: `CheckConstraint("capacity > 0", name="ck_events_capacity_positive")`.
  - Relationship to `Registration` (`cascade="all, delete-orphan"`).
- **FR-4 Registration Model.**
  - `id`: Integer, primary key, autoincrement.
  - `event_id`: Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True.
  - `full_name`: String(255), nullable=False.
  - `email`: String(255), nullable=False.
  - `organization`: String(255), nullable=True.
  - `contact_number`: String(64), nullable=False.
  - `qr_token`: String(64), nullable=False, unique=True, index=True.
  - `email_status`: String(16), nullable=False, default="pending" (`CHECK (email_status IN ('pending', 'sent', 'failed', 'skipped'))`).
  - `registered_at`: DateTime, nullable=False, server_default=func.now().
  - `checked_in_at`: DateTime, nullable=True.
  - `created_at`: DateTime, nullable=False, server_default=func.now().
  - `updated_at`: DateTime, nullable=False, server_default=func.now(), onupdate=func.now().
  - Table constraint: `UniqueConstraint("event_id", "email", name="uq_registrations_event_email")`.
- **FR-5 Alembic Integration.**
  - `migrations/env.py` updated to import `app.models` so `Base.metadata` registers all tables.
  - Revision generated: `001_initial_schema.py`. Upgrade creates all tables, constraints, foreign keys, and indexes. Downgrade drops them cleanly.
- **FR-6 Test Fixtures.**
  - `tests/support/db_fixtures.py` provides database session fixtures that assert `TEST_DATABASE_URL` matches `assert_test_database_url` before binding engines or creating tables.
  - In-memory SQLite fallback or guarded test MySQL testing mode for pure unit tests when MySQL server is not locally running during CI.

## 6. Non-Functional Requirements

- **Engine and Charset:** InnoDB, utf8mb4 collation (`utf8mb4_unicode_ci` / default) (D1).
- **Security:** No secrets or credentials hardcoded in migration scripts or model definitions (S4).
- **Time Discipline:** Naive `DATETIME` without UTC/timezone conversion (D10).
- **Alembic Authority:** Zero calls to `create_all` in application code (D7).

## 7. Acceptance Criteria Checklist

- [ ] Models `Organizer`, `Event`, and `Registration` defined with complete type annotations.
- [ ] Foreign keys defined: `events.organizer_id -> organizers.id`, `registrations.event_id -> events.id ON DELETE CASCADE`.
- [ ] Unique constraints: `organizers.firebase_uid`, `organizers.email`, `events.slug`, `registrations.qr_token`, `(registrations.event_id, registrations.email)`.
- [ ] Check constraints: `capacity > 0` on events; valid status values on events and registrations.
- [ ] Alembic `001_initial_schema.py` contains complete schema matching `Base.metadata`.
- [ ] Pytest suite validates all constraints (foreign key cascade, check constraints, unique constraints) and passes 100%.
