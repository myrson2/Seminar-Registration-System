# Project Context & Living Record — Seminar Registration System

**Last Updated:** 2026-11-26
**Milestone:** M1 — Milestone 1 (Local Demo)

---

## 1. Executive Summary

Milestone 1 Workstream 1 (WS1 Foundation) has been completely implemented and validated. The repository now features a fully functional, test-driven backend skeleton (FastAPI, Pydantic settings, standardized error envelope, CORS restriction, database plumbing, and Alembic configuration) along with a Vite + React + TypeScript frontend scaffold containing a typed API client, placeholder routing, and zero-defect lint/build pipelines.

All architectural, security, and data-integrity rules designated for WS1 in [specs/constitution.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/constitution.md) are strictly satisfied.

---

## 2. Implementation Inventory

### Governance & Specifications
- [specs/feature/2026-11-26-ws1-foundation/specification.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-ws1-foundation/specification.md)
- [specs/feature/2026-11-26-ws1-foundation/plan.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-ws1-foundation/plan.md)
- [specs/feature/2026-11-26-ws1-foundation/implementation.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-ws1-foundation/implementation.md)
- [specs/feature/2026-11-26-ws1-foundation/task.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-ws1-foundation/task.md)
- [specs/feature/2026-11-26-ws1-foundation/validation.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-ws1-foundation/validation.md)

### Repository Root
- [.gitignore](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/.gitignore) — Comprehensive ignores for `.env`, virtualenvs, build artifacts, test caches, and node_modules.
- [.npmrc](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/.npmrc) — Pinned exact dependency installations (`save-exact=true`).
- [README.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/README.md) — Comprehensive developer setup and onboarding guide.

### Backend (`backend/`)
- [backend/requirements.txt](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/requirements.txt) — Pinned runtime dependencies (`fastapi`, `uvicorn`, `pydantic`, `pydantic-settings`, `sqlalchemy`, `alembic`, `pymysql`).
- [backend/requirements-dev.txt](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/requirements-dev.txt) — Development and testing dependencies (`pytest`, `httpx`).
- [backend/pyproject.toml](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/pyproject.toml) — Pytest configuration with isolated paths and disabled cache provider.
- [backend/.env.example](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/.env.example) — Complete configuration template covering all §8 env variables.
- [backend/app/main.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/main.py) — Application factory `create_app()`, CORS middleware registration, and error handlers.
- [backend/app/core/config.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/config.py) — Env-only `Settings` class with strict CORS origin validation (no wildcard, no trailing slashes/paths).
- [backend/app/core/errors.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/errors.py) — Pure `DomainError` representation decoupled from HTTP constructs.
- [backend/app/api/health.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/health.py) — Dependency-free `GET /health` endpoint.
- [backend/app/api/errors.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/errors.py) — Centralized exception handlers ensuring uniform `{code, message}` shape (and `details` for 422) with zero traceback disclosure.
- [backend/app/db/base.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/db/base.py) — Declarative SQLAlchemy base.
- [backend/app/db/session.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/db/session.py) — Lazy database engine and `get_db()` generator with ping verification.
- [backend/alembic.ini](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/alembic.ini) — Migration settings with blank `sqlalchemy.url` to prevent secret leakage.
- [backend/migrations/env.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/migrations/env.py) — Dynamic URL binding from `Settings` and `Base.metadata`.
- [backend/tests/support/db_guard.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/tests/support/db_guard.py) — Safety function enforcing tests connect strictly to `seminar_registration_test`.
- [backend/tests/conftest.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/tests/conftest.py) — Pytest fixtures for test client and settings.
- Unit tests: `test_settings.py`, `test_health.py`, `test_errors.py`, `test_cors.py`, `test_db_guard.py`, `test_alembic_config.py`.

### Frontend (`frontend/`)
- [frontend/package.json](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/package.json) — React 19, TypeScript, Vite, React Router, Vitest, ESLint.
- [frontend/.env.example](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/.env.example) — Frontend environment documentation.
- [frontend/src/api/client.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/client.ts) — Typed `apiFetch<T>` wrapper mapping `{code, message, details}` to typed `ApiError`.
- [frontend/src/api/client.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/client.test.ts) — 7 comprehensive Vitest unit tests verifying error normalization and network failures.
- [frontend/src/App.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/App.tsx) — Client-side router mounting placeholder routes (`/`, `/e/:slug`, `*`).

---

## 3. Architectural & Design Decisions

1. **Toolchain Harmonization (`uv` for Python):**
   - The initial plan noted Python Store alias conflicts on Windows. Adopted `uv venv --python 3.14 .venv` and `uv pip install -r requirements-dev.txt --python .venv`.
   - Tool execution is strictly standardized to `.venv\Scripts\python -m <tool>`.
2. **Centralized Error & Masking Strategy:**
   - Implemented `register_exception_handlers` in `app/api/errors.py`. Starlette/FastAPI validation exceptions, HTTP exceptions, `DomainError`, and unexpected errors all produce `{ "code": str, "message": str }`. 500 errors conceal tracebacks while safely logging method, path, and error type.
3. **Pure URL Safety Guard:**
   - Created `assert_test_database_url` inside `backend/tests/support/db_guard.py`. The guard parses URLs via `make_url` purely in memory without network I/O, guaranteeing that future test fixtures will abort immediately if targeted against a non-test database.
4. **Zero-Revision Alembic Authority:**
   - Configured Alembic to resolve connection strings lazily via `get_settings().database_url` while keeping `alembic.ini` free of static credentials. Zero revisions committed in WS1 (models arrive in WS2).

---

## 4. Verification & Test Evidence

### Backend Pytest Suite
Ran `.venv\Scripts\python -m pytest` from `backend/`:
```text
collected 28 items

tests\test_alembic_config.py ..                                          [  7%]
tests\test_cors.py ..                                                    [ 14%]
tests\test_db_guard.py ..........                                        [ 50%]
tests\test_errors.py ......                                              [ 71%]
tests\test_health.py .                                                   [ 75%]
tests\test_settings.py .......                                           [100%]

======================== 28 passed, 1 warning in 1.39s ========================
```

### Alembic Verification
Ran `.venv\Scripts\python -m alembic heads` from `backend/`:
```text
(0 revisions found; cleanly exited with returncode 0)
```

### Frontend Test & Build Suite
Ran `npm.cmd run test`, `npm.cmd run lint`, and `npm.cmd run build` from `frontend/`:
```text
✓ src/api/client.test.ts (7 tests) 23ms
Test Files  1 passed (1)
     Tests  7 passed (7)

eslint . -> exit code 0 (clean)

tsc -b && vite build ->
dist/index.html                   0.45 kB
dist/assets/index-ByN4s6VW.css    0.13 kB
dist/assets/index-BKOWVacQ.js   257.09 kB
✓ built in 127ms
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

## 6. Known Limitations & Next Workstream Handoff (WS2)

- **No Relational Tables Yet:** WS1 deliberately created zero database tables.
- **Next Up — WS2 (Data Layer):**
  - Implement SQLAlchemy models for `Organizer`, `Event`, and `Registration` in `app/models/`.
  - Enforce foreign keys, unique constraints (e.g., `(event_id, email)`, `slug`, `qr_token`), and `CHECK (capacity > 0)`.
  - Author and apply the initial Alembic migration.
  - Connect MySQL test fixtures guarded by `assert_test_database_url`.
