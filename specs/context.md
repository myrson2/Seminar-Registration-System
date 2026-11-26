# Project Context & Living Record — Seminar Registration System

**Last Updated:** 2026-11-27
**Milestone:** M1 — Milestone 1 (Local Demo)

---

## 1. Executive Summary

Milestone 1 Workstream 1 (WS1 Foundation), the **Landing Page UI** feature, and **Workstream 2 (WS2: Data Layer)** have been completely implemented and validated. The repository features:
- A test-driven FastAPI backend skeleton with Pydantic settings, standardized error envelope, CORS restriction, and database plumbing.
- Complete relational data models (`Organizer`, `Event`, `Registration`) with table check constraints, foreign keys, cascade deletions, and unique constraints.
- Initial versioned Alembic schema revision (`001_initial_schema.py`) producing DDL for MySQL 8 InnoDB `utf8mb4`.
- Reusable, guarded test database fixtures supporting both real test databases (strictly validated by `assert_test_database_url`) and zero-setup in-memory SQLite fixtures with foreign keys and check constraints enforced.
- A polished Vite + React + TypeScript frontend featuring a single-viewport responsive landing page (`SiteHeader`, `Hero`, `SiteFooter`, local `hero.svg`), placeholder route handling for organizer and public events, and a typed API client.

All architectural, security, and data-integrity rules in [specs/constitution.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/constitution.md) (including Axiom 1, Axiom 3, D1, D2, D3, D4, D7, D9, D10) are strictly satisfied.

---

## 2. Implementation Inventory

### Governance & Specifications
- [specs/feature/2026-11-26-ws1-foundation/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-ws1-foundation/) — WS1 Foundation suite.
- [specs/feature/2026-11-26-landing-page-ui/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-landing-page-ui/) — Landing Page UI suite.
- [specs/feature/2026-11-27-ws2-data-layer/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-ws2-data-layer/) — WS2 Data Layer suite.

### Repository Root
- [.gitignore](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/.gitignore) — Comprehensive ignores for `.env`, virtualenvs, build artifacts, test caches, and node_modules.
- [.npmrc](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/.npmrc) — Pinned exact dependency installations (`save-exact=true`).
- [README.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/README.md) — Comprehensive developer setup and onboarding guide.

### Backend (`backend/`)
- [backend/requirements.txt](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/requirements.txt) — Pinned runtime dependencies (`fastapi`, `uvicorn`, `pydantic`, `pydantic-settings`, `sqlalchemy`, `alembic`, `pymysql`).
- [backend/requirements-dev.txt](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/requirements-dev.txt) — Development and testing dependencies (`pytest`, `httpx`).
- [backend/pyproject.toml](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/pyproject.toml) — Pytest configuration.
- [backend/.env.example](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/.env.example) — Complete configuration template covering all §8 env variables.
- [backend/app/main.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/main.py) — Application factory `create_app()`, CORS middleware registration, and error handlers.
- [backend/app/core/config.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/config.py) — Env-only `Settings` class with strict CORS origin validation.
- [backend/app/core/errors.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/errors.py) — Pure `DomainError` representation.
- [backend/app/api/health.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/health.py) — Dependency-free `GET /health` endpoint.
- [backend/app/api/errors.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/errors.py) — Uniform `{code, message}` error handler with zero traceback leakage.
- [backend/app/db/base.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/db/base.py) — Declarative SQLAlchemy base.
- [backend/app/db/session.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/db/session.py) — Lazy database engine and `get_db()` generator with ping verification.
- [backend/app/models/organizer.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/models/organizer.py) — `Organizer` model (`firebase_uid`, `email` unique constraints).
- [backend/app/models/event.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/models/event.py) — `Event` model (`capacity > 0` check, status check, FK to `organizers.id`).
- [backend/app/models/registration.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/models/registration.py) — `Registration` model (FK cascade to `events.id`, unique `(event_id, email)`, unique `qr_token`, `email_status` check).
- [backend/app/models/__init__.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/models/__init__.py) — Models package re-exports.
- [backend/alembic.ini](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/alembic.ini) — Migration settings with blank `sqlalchemy.url`.
- [backend/migrations/env.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/migrations/env.py) — Dynamic URL binding from `Settings` and `Base.metadata` including `app.models`.
- [backend/migrations/versions/001_initial_schema.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/migrations/versions/001_initial_schema.py) — Initial schema revision for `organizers`, `events`, and `registrations`.
- [backend/tests/support/db_guard.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/tests/support/db_guard.py) — Safety function enforcing tests connect strictly to `seminar_registration_test`.
- [backend/tests/support/db_fixtures.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/tests/support/db_fixtures.py) — Fixtures providing transactional session isolation.
- Unit & integration tests: `test_settings.py`, `test_health.py`, `test_errors.py`, `test_cors.py`, `test_db_guard.py`, `test_alembic_config.py`, `test_models.py`, `test_migrations.py`, `test_db_integration.py` (72 passing backend tests).

### Frontend (`frontend/`)
- [frontend/package.json](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/package.json) — React 19, TypeScript, Vite, React Router, Vitest, ESLint.
- [frontend/public/hero.svg](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/public/hero.svg) — Local vector graphic.
- [frontend/src/index.css](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/index.css) — 100dvh layout grid with responsive collapse.
- [frontend/src/components/SiteHeader.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/SiteHeader.tsx), [Hero.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/Hero.tsx), [SiteFooter.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/SiteFooter.tsx).
- [frontend/src/routes/LandingPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/LandingPage.tsx), [PlaceholderPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/PlaceholderPage.tsx), [App.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/App.tsx).
- [frontend/src/api/client.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/client.ts) & [frontend/src/lib/apiClient.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/apiClient.ts).
- Frontend tests: `client.test.ts`, `apiClient.test.ts`, `hero.test.ts`, `routes.test.ts` (19 passing Vitest tests).

---

## 3. Architectural & Design Decisions

1. **Relational Integrity Enforced in Schema:**
   - Declared explicit check constraints (`capacity > 0`, valid statuses), unique indexes (`slug`, `qr_token`, `(event_id, email)`), and foreign key cascades (`ON DELETE CASCADE` for event registrations) directly in the database models and initial migration DDL.
2. **Dual-Mode Test Database Fixtures:**
   - Supported both live MySQL test execution (strictly guarded against non-test databases by `assert_test_database_url`) and local in-memory SQLite fixtures enforcing foreign keys via `PRAGMA foreign_keys = ON`, allowing all integration tests to run with sub-second execution speed.
3. **Alembic Version Authority:**
   - Configured `migrations/env.py` with `target_metadata = Base.metadata`, authored `001_initial_schema.py` covering all tables, and confirmed that `alembic heads` reports exactly 1 revision.
4. **Single-Viewport Responsive Hero Architecture:**
   - Used pure CSS grid (`auto 1fr auto`) spanning `100dvh` with responsive stacking for smaller screens.

---

## 4. Verification & Test Evidence

### Backend Pytest Suite
Ran `.venv\Scripts\python -m pytest` from `backend/`:
```text
collected 72 items

tests\test_alembic_config.py ..                                          [  2%]
tests\test_cors.py ..                                                    [  5%]
tests\test_db_guard.py ..........                                        [ 19%]
tests\test_db_integration.py ..........                                  [ 33%]
tests\test_errors.py ......                                              [ 41%]
tests\test_health.py .                                                   [ 43%]
tests\test_migrations.py ...                                             [ 47%]
tests\test_models.py ...............................                     [ 90%]
tests\test_settings.py .......                                           [100%]

======================== 72 passed, 1 warning in 0.79s ========================
```

### Alembic Verification
Ran `.venv\Scripts\python -m alembic heads` from `backend/`:
```text
001 (head)
```

### Frontend Test & Build Suite
Ran `npm.cmd run test`, `npm.cmd run lint`, and `npm.cmd run build` from `frontend/`:
```text
Test Files  4 passed (4)
     Tests  19 passed (19)

eslint . -> clean (0 errors, 0 warnings)
tsc -b && vite build -> production build clean (0 errors)
```

---

## 5. Operational Runbook

### Backend Setup & Execution
```powershell
cd backend
uv venv --python 3.14 .venv
uv pip install -r requirements-dev.txt --python .venv
Copy-Item .env.example .env
.venv\Scripts\python -m pytest
.venv\Scripts\python -m alembic heads
.venv\Scripts\python -m uvicorn app.main:app --reload
```

### Frontend Setup & Execution
```powershell
cd frontend
npm.cmd install
Copy-Item .env.example .env
npm.cmd run test
npm.cmd run lint
npm.cmd run build
npm.cmd run dev
```

---

## 6. Known Limitations & Next Workstream Handoff (WS3: Auth)

- **Next Up — WS3 (Auth):**
  - Configure Firebase Admin SDK server-side dependency `get_current_organizer` validating Firebase ID tokens.
  - Enforce `ORGANIZER_ALLOWLIST` (returning 403 or 401 per constitution).
  - Implement `GET /api/auth/me` upserting the `organizers` row.
  - Implement frontend Firebase Google Sign-In button and auth context.
