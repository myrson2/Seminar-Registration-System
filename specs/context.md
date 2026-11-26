# Project Context & Living Record — Seminar Registration System

**Last Updated:** 2026-11-27
**Milestone:** M1 — Milestone 1 (Local Demo)

---

## 1. Executive Summary

Milestone 1 Workstream 1 (WS1 Foundation), the **Landing Page UI** feature, **Workstream 2 (WS2: Data Layer)**, and **Workstream 3 (WS3: Auth - Organizer Google Login & Allowlist)** have been completely implemented and validated. The repository features:
- A test-driven FastAPI backend skeleton with Pydantic settings, standardized error envelope, CORS restriction, and database plumbing.
- Complete relational data models (`Organizer`, `Event`, `Registration`) with table check constraints, foreign keys, cascade deletions, and unique constraints.
- Initial versioned Alembic schema revision (`001_initial_schema.py`) producing DDL for MySQL 8 InnoDB `utf8mb4`.
- Reusable, guarded test database fixtures supporting both real test databases (strictly validated by `assert_test_database_url`) and zero-setup in-memory SQLite fixtures with foreign keys and check constraints enforced.
- A complete authentication layer for organizers:
  - **Backend:** `firebase-admin` server-side token verification, `get_current_organizer` shared dependency (S2), allowlist enforcement (S10) with 403 `organizer_not_allowed`, and `GET /api/auth/me` with idempotent upsert into `organizers`.
  - **Frontend:** Firebase JS SDK (`13.4.0`), `AuthContext` with memory-only token storage (S4), `/login` page with Google popup login and allowlist error feedback, `ProtectedRoute` redirection guard (`/login?next=...`), and `SiteHeader` account bar (email + Sign Out).
- A polished Vite + React + TypeScript frontend featuring a single-viewport responsive landing page (`SiteHeader`, `Hero`, `SiteFooter`, local `hero.svg`), placeholder route handling for organizer and public events, and a typed API client.

All architectural, security, and data-integrity rules in [specs/constitution.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/constitution.md) (including Axioms 1, 2, 3, 5, 7, 8; S1, S2, S3, S4, S10, S12; D1, D2, D3, D4, D7, D9, D10; §5 status codes) are strictly satisfied.

---

## 2. Implementation Inventory

### Governance & Specifications
- [specs/feature/2026-11-26-ws1-foundation/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-ws1-foundation/) — WS1 Foundation suite.
- [specs/feature/2026-11-26-landing-page-ui/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-landing-page-ui/) — Landing Page UI suite.
- [specs/feature/2026-11-27-ws2-data-layer/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-ws2-data-layer/) — WS2 Data Layer suite.
- [specs/feature/2026-11-27-ws3-auth/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-ws3-auth/) — WS3 Auth suite.

### Repository Root
- [.gitignore](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/.gitignore) — Comprehensive ignores for `.env`, virtualenvs, build artifacts, test caches, node_modules, and `backend/secrets/`.
- [.npmrc](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/.npmrc) — Pinned exact dependency installations (`save-exact=true`).
- [README.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/README.md) — Comprehensive developer setup and onboarding guide.

### Backend (`backend/`)
- [backend/requirements.txt](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/requirements.txt) — Pinned runtime dependencies (`fastapi`, `uvicorn`, `pydantic`, `pydantic-settings`, `sqlalchemy`, `alembic`, `pymysql`, `firebase-admin`).
- [backend/requirements-dev.txt](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/requirements-dev.txt) — Development and testing dependencies (`pytest`, `httpx`).
- [backend/pyproject.toml](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/pyproject.toml) — Pytest configuration.
- [backend/.env.example](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/.env.example) — Complete configuration template covering all §8 env variables.
- [backend/app/main.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/main.py) — Application factory `create_app()`, CORS middleware registration, error handlers, and `/api` router mount (including `auth.router`).
- [backend/app/core/config.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/config.py) — `Settings` class with CORS validation, `firebase_service_account_json`, and normalized `organizer_allowlist`.
- [backend/app/core/firebase.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/firebase.py) — Lazy singleton `get_firebase_app()` and `verify_firebase_token()`.
- [backend/app/core/auth.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/auth.py) — Pure `check_allowlist()` function and shared `get_current_organizer` dependency.
- [backend/app/core/errors.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/errors.py) — Pure `DomainError` representation.
- [backend/app/api/auth.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/auth.py) — `GET /api/auth/me` endpoint.
- [backend/app/api/health.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/health.py) — Dependency-free `GET /health` endpoint.
- [backend/app/api/errors.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/errors.py) — Uniform `{code, message}` error handler mapping `organizer_not_allowed -> 403` and `invalid_token -> 401`.
- [backend/app/db/base.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/db/base.py) & [backend/app/db/session.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/db/session.py) — SQLAlchemy base, engine, and session provider.
- [backend/app/models/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/models/) — `Organizer`, `Event`, `Registration` declarative models.
- [backend/migrations/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/migrations/) — Alembic config and `001_initial_schema.py`.
- [backend/tests/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/tests/) — Unit and integration tests (88 passing backend tests across settings, auth units, auth APIs, health, CORS, database guard, migrations, and model constraints).

### Frontend (`frontend/`)
- [frontend/package.json](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/package.json) — React 19, TypeScript, Vite, React Router, Vitest, ESLint, Firebase JS SDK (`13.4.0`).
- [frontend/.env.example](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/.env.example) — Documents `VITE_API_BASE_URL` and `VITE_FIREBASE_*` configuration.
- [frontend/src/lib/firebase.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/firebase.ts) — Client Firebase App and Auth initialization.
- [frontend/src/context/AuthContext.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/context/AuthContext.tsx) — `AuthProvider` and `useAuth()` hook with memory-only token storage (S4).
- [frontend/src/components/ProtectedRoute.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/ProtectedRoute.tsx) — Route protection wrapper redirecting unauthenticated users to `/login?next=...`.
- [frontend/src/routes/LoginPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/LoginPage.tsx) — Organizer login page with Google popup and allowlist 403 error feedback.
- [frontend/src/components/SiteHeader.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/SiteHeader.tsx) — Header displaying organizer email and Sign Out action on organizer pages while keeping public landing page clean.
- [frontend/src/api/client.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/client.ts) & [frontend/src/lib/apiClient.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/apiClient.ts) — Typed API fetch wrapper with Bearer token injection.
- Frontend tests: `client.test.ts`, `apiClient.test.ts`, `hero.test.ts`, `routes.test.ts`, `AuthContext.test.tsx` (32 passing Vitest tests).

---

## 3. Architectural & Design Decisions

1. **Server-Side Token Verification & Allowlist Enforcement:**
   - Identity is determined strictly by verifying Firebase ID tokens server-side via `firebase-admin` (S2, S3).
   - Only Google-verified email addresses are accepted (`email_verified is True`).
   - Emails are trimmed and lowercased before allowlist check (S12). Rejection returns 403 `organizer_not_allowed` per amended constitution §5.
2. **In-Memory Token Discipline:**
   - ID tokens are stored exclusively in React state / memory (S4), never in `localStorage` or `sessionStorage`.
3. **Protected Route Redirection:**
   - Organizer routes (`/events`, `/events/new`) redirect unauthenticated visitors to `/login?next=...`. Upon login, the user is forwarded back to their original destination.
4. **Zero-Setup Test Isolation:**
   - Pytest suites mock token verification stubs — zero live Google network calls during automated test execution.
   - Dual-mode test database fixtures allow rapid SQLite in-memory tests or live MySQL runs.

---

## 4. Verification & Test Evidence

### Backend Pytest Suite
Ran `.venv\Scripts\python -m pytest` from `backend/`:
```text
collected 88 items

tests\test_alembic_config.py ..                                          [  2%]
tests\test_auth_api.py ........                                          [ 11%]
tests\test_auth_unit.py .....                                            [ 17%]
tests\test_cors.py ..                                                    [ 19%]
tests\test_db_guard.py ..........                                        [ 30%]
tests\test_db_integration.py ..........                                  [ 42%]
tests\test_errors.py ......                                              [ 48%]
tests\test_health.py .                                                   [ 50%]
tests\test_migrations.py ...                                             [ 53%]
tests\test_models.py ...............................                     [ 88%]
tests\test_settings.py ..........                                        [100%]

======================== 88 passed, 1 warning in 0.71s ========================
```

### Frontend Test & Build Suite
Ran `npm.cmd run test`, `npm.cmd run lint`, and `npm.cmd run build` from `frontend/`:
```text
Test Files  5 passed (5)
     Tests  32 passed (32)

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

## 6. Known Limitations & Next Workstream Handoff (WS4: Organizer Events)

- **Next Up — WS4 (Organizer Events):**
  - Implement Event CRUD endpoints:
    - `POST /api/events` (create event with auto-generated 8-character base62 slug per D11).
    - `GET /api/events` (list organizer's events with registered/checked-in counts).
    - `GET /api/events/{event_id}` (ownership checked, returns 404 on unowned events per S5).
    - `PATCH /api/events/{event_id}` (partial update, capacity cannot be lowered below current registration count per D8).
    - `POST /api/events/{event_id}/open` and `POST /api/events/{event_id}/close`.
    - `GET /api/events/{event_id}/registrations` (attendee list).
  - Implement organizer event management dashboard UI on the frontend.
