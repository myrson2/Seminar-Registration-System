# Project Context & Living Record — Seminar Registration System

**Last Updated:** 2026-11-27
**Milestone:** M1 — Milestone 1 (Local Demo)

---

## 1. Executive Summary

Milestone 1 Workstream 1 (WS1 Foundation), the **Landing Page UI** feature, **Workstream 2 (WS2: Data Layer)**, **Workstream 3 (WS3: Auth - Organizer Google Login & Allowlist)**, and the **App Shell & Dashboard** feature (`2026-11-27-app-shell-dashboard`, superseding Landing Page UI FR-1/FR-2/FR-6) have been completely implemented and validated. The repository features:
- A test-driven FastAPI backend skeleton with Pydantic settings, standardized error envelope, CORS restriction, and database plumbing.
- Complete relational data models (`Organizer`, `Event`, `Registration`) with table check constraints, foreign keys, cascade deletions, and unique constraints.
- Initial versioned Alembic schema revision (`001_initial_schema.py`) producing DDL for MySQL 8 InnoDB `utf8mb4`.
- Reusable, guarded test database fixtures supporting both real test databases (strictly validated by `assert_test_database_url`) and zero-setup in-memory SQLite fixtures with foreign keys and check constraints enforced.
- A complete authentication layer for organizers:
  - **Backend:** `firebase-admin` server-side token verification, `get_current_organizer` shared dependency (S2), allowlist enforcement (S10) with 403 `organizer_not_allowed`, and `GET /api/auth/me` with idempotent upsert into `organizers`.
  - **Frontend:** Firebase JS SDK (`13.4.0`), `AuthContext` with memory-only token storage (S4), `/login` page with Google popup login, allowlist error feedback, safe internal return-path resolution (`resolveReturnPath`), and authenticated back-navigation redirect guard (`ProtectedRoute` + `LoginPage`).
- A unified Vite + React + TypeScript App Shell & Organizer Dashboard:
  - **Single-CTA Hero (`HeroOverride`):** Replaces the earlier two-button hero with one `View the app` primary action routing to `/events` when signed in or `/login?next=/events` when signed out, keeping local `hero.svg` and single-line footer.
  - **Shared Navigation Shell (`AppShell`):** 3-column header grid with `Seminar Hub` logo left, centered `Home` (`/`) and `Events` (`/events`) links, and right-aligned `Sign in` (when signed out) or organizer email + `Sign Out` (when signed in), with no attendee registration (`Register`) link (S1).
  - **Organizer Dashboard (`DashboardPage`):** Centered `Create Event` (`/events/new`) action above an empty `"Your events"` section when no events exist, and owner-scoped event cards (title, naive local date, status badge, `registered_count/capacity`, `/e/:slug` share link) populated via `GET /api/events` with `Authorization: Bearer <token>` and `401 -> /login` handling (S5, Axiom 6).

All architectural, security, and data-integrity rules in [specs/constitution.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/constitution.md) (including Axioms 1, 2, 3, 5, 6, 7, 8; S1, S2, S3, S4, S5, S10, S12; D1, D2, D3, D4, D7, D9, D10; §5 status codes) are strictly satisfied.

---

## 2. Implementation Inventory

### Governance & Specifications
- [specs/feature/2026-11-26-ws1-foundation/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-ws1-foundation/) — WS1 Foundation suite.
- [specs/feature/2026-11-26-landing-page-ui/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-landing-page-ui/) — Landing Page UI suite (layout, local SVG, footer; hero/nav superseded by App Shell & Dashboard).
- [specs/feature/2026-11-27-ws2-data-layer/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-ws2-data-layer/) — WS2 Data Layer suite.
- [specs/feature/2026-11-27-ws3-auth/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-ws3-auth/) — WS3 Auth suite.
- [specs/feature/2026-11-27-app-shell-dashboard/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-app-shell-dashboard/) — App Shell & Dashboard suite.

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
- [backend/tests/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/tests/) — Unit and integration tests (90 passing backend tests across settings, auth units, auth APIs, health, CORS, database guard, migrations, and model constraints).

### Frontend (`frontend/`)
- [frontend/package.json](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/package.json) — React 19, TypeScript, Vite, React Router, Vitest, ESLint, Firebase JS SDK (`13.4.0`).
- [frontend/.env.example](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/.env.example) — Documents `VITE_API_BASE_URL` and `VITE_FIREBASE_*` configuration.
- [frontend/src/App.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/App.tsx) — Router mounting `LandingPage` (`/`), `LoginPage` (`/login`), protected `DashboardPage` (`/events`), protected `/events/new`, `/e/:slug`, and `*`.
- [frontend/src/index.css](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/index.css) — Vanilla CSS rules for 100dvh shell, 3-column centered nav header, responsive hero, and dashboard empty/card layouts.
- [frontend/src/components/HeroOverride.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/HeroOverride.tsx) — Single-CTA hero (`View the app`) targeting `/events` or `/login?next=/events` alongside local `/hero.svg`.
- [frontend/src/components/AppShell.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/AppShell.tsx) — Shared navigation shell (`Seminar Hub` left, `Home`/`Events` centered, `Sign in` vs organizer email + `Sign Out` right; no `Register`).
- [frontend/src/routes/DashboardPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/DashboardPage.tsx) — Organizer dashboard with centered `Create Event` empty state and owner-scoped event cards from `GET /api/events`.
- [frontend/src/routes/LoginPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/LoginPage.tsx) — Organizer login page inside `AppShell` with Google popup, allowlist 403 error feedback, `resolveReturnPath`, and authenticated redirect guard.
- [frontend/src/routes/LandingPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/LandingPage.tsx) & [frontend/src/routes/PlaceholderPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/PlaceholderPage.tsx) — Public landing and placeholder routes wrapped in `AppShell`.
- [frontend/src/lib/firebase.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/firebase.ts) — Client Firebase App and Auth initialization.
- [frontend/src/context/AuthContext.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/context/AuthContext.tsx) — `AuthProvider` and `useAuth()` hook with memory-only token storage (S4).
- [frontend/src/components/ProtectedRoute.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/ProtectedRoute.tsx) — Route protection wrapper redirecting unauthenticated users to `/login?next=...`.
- [frontend/src/api/client.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/client.ts) & [frontend/src/lib/apiClient.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/apiClient.ts) — Typed API fetch wrapper with `VITE_API_BASE_URL` and Bearer token injection.
- Frontend tests: [hero.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/hero.test.ts), [nav.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/nav.test.ts), [redirect.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/redirect.test.ts), [dashboard.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/dashboard.test.ts), [client.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/client.test.ts), [apiClient.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/apiClient.test.ts), [routes.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/routes.test.ts), [AuthContext.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/context/AuthContext.test.tsx) (46 passing Vitest tests across 8 test files).

---

## 3. Architectural & Design Decisions

1. **Server-Side Token Verification & Allowlist Enforcement:**
   - Identity is determined strictly by verifying Firebase ID tokens server-side via `firebase-admin` (S2, S3).
   - Only Google-verified email addresses are accepted (`email_verified is True`).
   - Emails are trimmed and lowercased before allowlist check (S12). Rejection returns 403 `organizer_not_allowed` per amended constitution §5.
2. **In-Memory Token Discipline:**
   - ID tokens are stored exclusively in React state / memory (S4), never in `localStorage` or `sessionStorage`.
3. **Protected Route Redirection & Login Return-Path Guard:**
   - Organizer routes (`/events`, `/events/new`) redirect unauthenticated visitors to `/login?next=...`. `resolveReturnPath` validates internal paths (defaulting unsafe or `/login` paths to `/events`), and `LoginPage` redirects already-authenticated organizers with `replace: true` so browser back-navigation never strands users on `/login`.
4. **Zero-Setup Test Isolation:**
   - Pytest suites mock token verification stubs — zero live Google network calls during automated test execution.
   - Dual-mode test database fixtures allow rapid SQLite in-memory tests or live MySQL runs.
5. **Live QA Hardening (Clock Skew & 500 CORS Headers):**
   - `verify_firebase_token()` configures `clock_skew_seconds=60` so freshly minted Google ID tokens succeed even when the host clock lags slightly behind Google's NTP servers.
   - `unhandled_exception_handler` attaches `Access-Control-Allow-Origin` for configured `CORS_ORIGINS` (S9) so browsers receive structured `500` JSON envelopes rather than misreporting CORS/network errors.
6. **App Shell & Owner-Scoped Dashboard (`2026-11-27-app-shell-dashboard`):**
   - Supersedes Landing Page UI FR-1, FR-2, and FR-6 via `HeroOverride` and `AppShell` without mutating the earlier Landing Page UI specification files.
   - `DashboardPage` consumes `GET /api/events` with `Authorization: Bearer <token>` and relies exclusively on server-side S5 ownership scoping (no client-side owner guessing or cross-organizer merging). A temporary `404 -> []` fallback in `loadDashboardEvents` keeps the empty dashboard functional locally until WS4 mounts `GET /api/events`.

---

## 4. Verification & Test Evidence

### Backend Pytest Suite
Ran `.venv\Scripts\python -m pytest` from `backend/`:
```text
collected 90 items

tests\test_alembic_config.py ..                                          [  2%]
tests\test_auth_api.py ........                                          [ 11%]
tests\test_auth_unit.py ......                                           [ 17%]
tests\test_cors.py ...                                                   [ 21%]
tests\test_db_guard.py ..........                                        [ 32%]
tests\test_db_integration.py ..........                                  [ 43%]
tests\test_errors.py ......                                              [ 50%]
tests\test_health.py .                                                   [ 51%]
tests\test_migrations.py ...                                             [ 54%]
tests\test_models.py ...............................                     [ 88%]
tests\test_settings.py ..........                                        [100%]

======================== 90 passed, 1 warning in 1.10s ========================
```

### Live MySQL & End-to-End Auth Verification
- Provisioned `seminar_registration` and `seminar_registration_test` (`utf8mb4`) in local MySQL 8.0 and verified `alembic upgrade head` (`001_initial_schema`).
- Verified end-to-end Google Sign-In popup → Firebase ID token verification → allowlist check → MySQL `organizers` upsert → `/events` redirect.

### Frontend Test & Build Suite
Ran `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run lint`, and `npm.cmd --prefix frontend run build`:
```text
Test Files  8 passed (8)
     Tests  46 passed (46)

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

- **Temporary Pre-WS4 Shortcut:** `loadDashboardEvents` in `DashboardPage.tsx` treats `404` on `GET /api/events` as an empty list (`[]`) until WS4 mounts the backend events router. Remove that `404` shortcut once WS4 `GET /api/events` is live.
- **Next Up — WS4 (Organizer Events):**
  - Implement Event CRUD endpoints:
    - `POST /api/events` (create event with auto-generated 8-character base62 slug per D11).
    - `GET /api/events` (list current organizer's events with registered/checked-in counts, wired directly into `DashboardPage`).
    - `GET /api/events/{event_id}` (ownership checked, returns 404 on unowned events per S5).
    - `PATCH /api/events/{event_id}` (partial update, capacity cannot be lowered below current registration count per D8).
    - `POST /api/events/{event_id}/open` and `POST /api/events/{event_id}/close`.
    - `GET /api/events/{event_id}/registrations` (attendee list).
  - Replace `/events/new` placeholder and add organizer event detail/edit UI views on the frontend.
