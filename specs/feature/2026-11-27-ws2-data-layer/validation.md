# WS2 Data Layer — Validation

**Feature folder:** `specs/feature/2026-11-27-ws2-data-layer/`
**Milestone:** M1 — Workstream WS2 (Data Layer)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 0. Seams Under Test

| Seam | Catches | Misses |
|---|---|---|
| SQLAlchemy `Base.metadata` inspection | Column types, nullability, unique constraint definitions, foreign key rules | MySQL execution engine syntax quirks |
| Alembic `ScriptDirectory` & upgrade revision | Broken migration syntax, un-registered models | Database connection timeouts |
| Transactional Test Session Fixture | CheckConstraint failures, UniqueConstraint collisions, CASCADE deletes | Network partition errors |

## 1. Automated Test Matrix

| Test file | Coverage target | Key cases & invariants |
|---|---|---|
| `backend/tests/test_models.py` | FR-1, FR-2, FR-3, FR-4 | Model columns, nullability, table names, constraints present in metadata |
| `backend/tests/test_migrations.py` | FR-5 | Alembic detects models, exactly 1 revision head exists |
| `backend/tests/test_db_integration.py` | FR-2, FR-3, FR-4, FR-6 | Duplicate (event_id, email) raises IntegrityError; capacity <= 0 raises IntegrityError; cascade delete deletes registrations |

## 2. Reference Fixtures

```python
SAMPLE_ORGANIZER = {
    "firebase_uid": "test_firebase_uid_12345",
    "email": "organizer@example.com"
}
SAMPLE_EVENT = {
    "title": "Tech Seminar 2026",
    "location": "Auditorium A",
    "starts_at": datetime(2026, 12, 1, 9, 0, 0),
    "ends_at": datetime(2026, 12, 1, 12, 0, 0),
    "capacity": 100,
    "slug": "abc12345",
    "status": "open"
}
```

## 3. Mandatory Governance Compliance Matrix

| Rule ID | Invariant | Enforcement | Verification |
|---|---|---|---|
| Axiom 1 | MySQL is the single source of truth | Schema models defined for all entities | `test_models.py` |
| Axiom 3 | Relational integrity enforced by schema | DB-level FKs, uniques, checks | `test_models.py`, `test_db_integration.py` |
| Axiom 5 | Demo-scale simplicity | Standard SQLAlchemy models, no sharding/queues | Code inspection |
| Axiom 8 | Tests are part of done | Test matrix covering all models & constraints | Pytest test suite |
| S4 | No secrets in DB or git | Models do not store tokens or service accounts | `test_models.py` column inspection |
| D1 | MySQL 8.0, InnoDB, utf8mb4 | Table collation and migration DDL | `001_initial_schema.py` |
| D2 | Foreign keys: events->organizers, registrations->events CASCADE | Declared on `ForeignKey` with `ondelete` | `test_models.py` |
| D3 | Unique constraints: firebase_uid, email, slug, qr_token, (event_id, email) | Declared on model columns and `__table_args__` | `test_models.py`, `test_db_integration.py` |
| D4 | `CHECK (capacity > 0)` | `CheckConstraint` on `Event` | `test_models.py`, `test_db_integration.py` |
| D7 | Alembic only; create_all forbidden in deployed envs | Revision `001_initial_schema.py` generated | `test_migrations.py` |
| D9 | `email_status` one of pending, sent, failed, skipped | CheckConstraint on `Registration` | `test_models.py` |
| D10 | Times stored as local naive DATETIME | `DateTime` without timezone on all models | `test_models.py` |
| D11 | Event slugs are 8-character base62 | String(16) column defined on `Event` | `test_models.py` |

Not applicable to this feature: S1, S2, S3, S5, S6, S7, S8, S9, S10, S11, S12; D5, D6, D8.

## 4. Manual QA & Exploratory Runbook

1. Activate virtual environment in `backend/`.
2. Run `.venv\Scripts\python -m pytest tests/test_models.py tests/test_migrations.py` -> verify all pass.
3. Run `.venv\Scripts\python -m alembic heads` -> verify exactly 1 head revision exists.
4. If MySQL is running locally, execute `.venv\Scripts\python -m alembic upgrade head` -> verify tables created in database.
5. Execute `.venv\Scripts\python -m alembic downgrade base` -> verify tables dropped cleanly.
