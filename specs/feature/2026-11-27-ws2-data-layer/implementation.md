# WS2 Data Layer — Implementation

**Feature folder:** `specs/feature/2026-11-27-ws2-data-layer/`
**Milestone:** M1 — Workstream WS2 (Data Layer)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Stack & Tooling

```powershell
# In backend/
.venv\Scripts\python -m pytest
.venv\Scripts\python -m alembic heads
.venv\Scripts\python -m alembic upgrade head
```

## 2. Architecture & File Structure

```text
backend/
├── app/
│   ├── db/
│   │   ├── base.py                 # Base(DeclarativeBase)
│   │   └── session.py              # Engine, SessionLocal, get_db()
│   └── models/
│       ├── __init__.py             # Re-exports Organizer, Event, Registration
│       ├── organizer.py            # Organizer model
│       ├── event.py                # Event model
│       └── registration.py         # Registration model
├── migrations/
│   ├── env.py                      # imports app.models for target_metadata
│   └── versions/
│       └── 001_initial_schema.py   # Initial migration revision
└── tests/
    ├── support/
    │   ├── db_guard.py             # assert_test_database_url()
    │   └── db_fixtures.py          # Session fixtures
    ├── test_models.py              # Model metadata & constraint unit tests
    ├── test_migrations.py          # Alembic script verification
    └── test_db_integration.py     # Schema integrity integration tests
```

## 3. Database Schema

### Table: `organizers`
| Column | Type | Nullable | Constraints / Index |
|---|---|---|---|
| `id` | INT | NO | Primary Key, Auto Increment |
| `firebase_uid` | VARCHAR(128) | NO | Unique, Index |
| `email` | VARCHAR(255) | NO | Unique, Index |
| `created_at` | DATETIME | NO | Default: `CURRENT_TIMESTAMP` |
| `updated_at` | DATETIME | NO | Default: `CURRENT_TIMESTAMP`, OnUpdate: `CURRENT_TIMESTAMP` |

### Table: `events`
| Column | Type | Nullable | Constraints / Index |
|---|---|---|---|
| `id` | INT | NO | Primary Key, Auto Increment |
| `organizer_id` | INT | NO | FK -> `organizers.id` (ON DELETE RESTRICT), Index |
| `slug` | VARCHAR(16) | NO | Unique, Index |
| `title` | VARCHAR(255) | NO | |
| `description` | TEXT | YES | |
| `location` | VARCHAR(255) | NO | |
| `starts_at` | DATETIME | NO | |
| `ends_at` | DATETIME | NO | |
| `capacity` | INT | NO | Check: `capacity > 0` |
| `status` | VARCHAR(16) | NO | Default: `'open'`, Check: `status IN ('open', 'closed')` |
| `created_at` | DATETIME | NO | Default: `CURRENT_TIMESTAMP` |
| `updated_at` | DATETIME | NO | Default: `CURRENT_TIMESTAMP`, OnUpdate: `CURRENT_TIMESTAMP` |

### Table: `registrations`
| Column | Type | Nullable | Constraints / Index |
|---|---|---|---|
| `id` | INT | NO | Primary Key, Auto Increment |
| `event_id` | INT | NO | FK -> `events.id` (ON DELETE CASCADE), Index |
| `full_name` | VARCHAR(255) | NO | |
| `email` | VARCHAR(255) | NO | Index |
| `organization` | VARCHAR(255) | YES | |
| `contact_number` | VARCHAR(64) | NO | |
| `qr_token` | VARCHAR(64) | NO | Unique, Index |
| `email_status` | VARCHAR(16) | NO | Default: `'pending'`, Check: `email_status IN ('pending', 'sent', 'failed', 'skipped')` |
| `registered_at` | DATETIME | NO | Default: `CURRENT_TIMESTAMP` |
| `checked_in_at` | DATETIME | YES | Default: `NULL` |
| `created_at` | DATETIME | NO | Default: `CURRENT_TIMESTAMP` |
| `updated_at` | DATETIME | NO | Default: `CURRENT_TIMESTAMP`, OnUpdate: `CURRENT_TIMESTAMP` |

**Table Constraints:**
- `UNIQUE KEY uq_registrations_event_email (event_id, email)`
- `CHECK ck_events_capacity_positive (capacity > 0)`

## 4. Core Logic & Models Sketch

```python
# app/models/organizer.py
class Organizer(Base):
    __tablename__ = "organizers"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    firebase_uid: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)
    events: Mapped[list["Event"]] = relationship(back_populates="organizer", cascade="all, delete-orphan")

# app/models/event.py
class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("capacity > 0", name="ck_events_capacity_positive"),
        CheckConstraint("status IN ('open', 'closed')", name="ck_events_status_valid"),
    )
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    organizer_id: Mapped[int] = mapped_column(ForeignKey("organizers.id", ondelete="RESTRICT"), nullable=False, index=True)
    slug: Mapped[str] = mapped_column(String(16), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    location: Mapped[str] = mapped_column(String(255), nullable=False)
    starts_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(16), server_default="open", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)
    organizer: Mapped["Organizer"] = relationship(back_populates="events")
    registrations: Mapped[list["Registration"]] = relationship(back_populates="event", cascade="all, delete-orphan")

# app/models/registration.py
class Registration(Base):
    __tablename__ = "registrations"
    __table_args__ = (
        UniqueConstraint("event_id", "email", name="uq_registrations_event_email"),
        CheckConstraint("email_status IN ('pending', 'sent', 'failed', 'skipped')", name="ck_registrations_email_status_valid"),
    )
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    organization: Mapped[str | None] = mapped_column(String(255), nullable=True)
    contact_number: Mapped[str] = mapped_column(String(64), nullable=False)
    qr_token: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    email_status: Mapped[str] = mapped_column(String(16), server_default="pending", nullable=False)
    registered_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    checked_in_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)
    event: Mapped["Event"] = relationship(back_populates="registrations")
```

## 5. Control Flow Sequence

```mermaid
sequenceDiagram
    participant Dev as Developer / CLI
    participant Alembic as Alembic CLI
    participant Env as migrations/env.py
    participant Models as app.models (Base.metadata)
    participant MySQL as MySQL 8.0 Server

    Dev->>Alembic: alembic upgrade head
    Alembic->>Env: execute migration context
    Env->>Models: read registered tables & metadata
    Env->>MySQL: apply DDL (CREATE TABLE organizers, events, registrations)
    MySQL-->>Alembic: success
    Alembic-->>Dev: head updated
```

## 6. Failure Handling

| Scenario | Status / Error | Handled By |
|---|---|---|
| Duplicate `(event_id, email)` | `IntegrityError` | Unique constraint `uq_registrations_event_email` |
| Duplicate `qr_token` | `IntegrityError` | Unique constraint on `qr_token` |
| Duplicate `events.slug` | `IntegrityError` | Unique constraint on `slug` |
| `capacity <= 0` | `IntegrityError` | Check constraint `ck_events_capacity_positive` |
| Invalid `email_status` | `IntegrityError` | Check constraint `ck_registrations_email_status_valid` |
| Event deletion | Cascade delete | `ForeignKey(..., ondelete="CASCADE")` |
