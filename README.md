# Seminar Registration System

A lightweight, robust seminar registration and ticketing system built with a **FastAPI** backend and a **React + TypeScript + Vite** frontend.

---

## 1. Prerequisites

- **uv 0.12+** — creates the Python environment and installs pinned dependencies. On this Windows setup `py.exe` is blocked, so use `uv` instead of `python`/`py`.
- **Python 3.14** — provisioned by `uv venv --python 3.14`.
- **Node.js 24 / npm 11** — use `npm.cmd` on Windows; `npm.ps1` may be blocked by execution policy.
- **MySQL Server 8.0+** — InnoDB and `utf8mb4`. Required from WS2 onward; WS1 unit tests need no live database.

---

## 2. Backend Setup & Execution

All backend commands run from `backend/`.

### 2.1 Create the environment

```powershell
cd backend
uv venv --python 3.14 .venv
uv pip install -r requirements-dev.txt --python .venv
```

### 2.2 Configure environment

```powershell
Copy-Item .env.example .env
```

Review the values in `.env`. The placeholders are enough for WS1 tests and the health endpoint.

### 2.3 Prepare MySQL (WS2+)

Create both databases in MySQL Workbench:

```sql
CREATE DATABASE seminar_registration CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE seminar_registration_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Apply the initial revision and confirm the migration head:

```powershell
.venv\Scripts\python -m alembic upgrade head
.venv\Scripts\python -m alembic heads
```

### 2.4 Run tests

```powershell
.venv\Scripts\python -m pytest
```

### 2.5 Start the development server

```powershell
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

Verify health at [http://localhost:8000/health](http://localhost:8000/health) (returns `{"status":"ok"}`). Interactive API docs are at [http://localhost:8000/docs](http://localhost:8000/docs).

---

## 3. Frontend Setup & Execution

All frontend commands run from `frontend/` using `npm.cmd` on Windows.

### 3.1 Install dependencies

```powershell
cd frontend
npm.cmd install
```

### 3.2 Configure environment

```powershell
Copy-Item .env.example .env
```

`VITE_API_BASE_URL` defaults to `http://localhost:8000`.

### 3.3 Run tests, lint, and build

```powershell
npm.cmd run test
npm.cmd run lint
npm.cmd run build
```

### 3.4 Start the development server

```powershell
npm.cmd run dev
```

The frontend is available at [http://localhost:5173](http://localhost:5173). Routes:

| Route | Purpose |
|---|---|
| `/` | Landing page with Create Event / View Events CTAs |
| `/login` | Organizer Google sign-in and return-path redirection |
| `/events/new` | Protected event creation form |
| `/events` | Protected organizer dashboard and event listing |
| `/events/:eventId/attendees` | Protected attendee roster and ticket resend |
| `/events/:eventId/check-in` | Protected attendee check-in and token entry |
| `/e/:slug` | Public event details and attendee registration |
| `*` | Not Found |

---

## 4. Firebase Setup (WS3)

Firebase supplies organizer identity only; organizer records remain in MySQL.

1. In the [Firebase console](https://console.firebase.google.com/), create a project and enable **Authentication → Sign-in method → Google**. Keep `localhost` in Authorized domains.
2. Register a Web app (`</>`) and copy its config into `frontend/.env` as `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID` (plus optional storage/messaging IDs).
3. In **Project settings → Service accounts**, generate a private key. Save it outside git, or under `backend/credentials/`, and point `FIREBASE_SERVICE_ACCOUNT_JSON` in `backend/.env` to that file path (or paste the raw JSON on one line).
4. Set `ORGANIZER_ALLOWLIST` to the verified Google emails allowed to sign in.

> Keep the service-account JSON out of git. If you place it under `backend/credentials/`, add that folder to `.gitignore`.

---

## 5. Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Required | Description | Example / Default | Consuming Workstream |
|---|---|---|---|---|
| `DATABASE_URL` | Yes | SQLAlchemy connection string for MySQL 8 + PyMySQL | `mysql+pymysql://app_user:change_me@127.0.0.1:3306/seminar_registration?charset=utf8mb4` | WS1, WS2, WS8 |
| `TEST_DATABASE_URL` | Yes | Dedicated test connection; database name must be exactly `seminar_registration_test` | `mysql+pymysql://app_user:change_me@127.0.0.1:3306/seminar_registration_test?charset=utf8mb4` | WS1, WS2 |
| `CORS_ORIGINS` | Yes | Comma-separated `http(s)://host[:port]` origins; wildcard `*` is forbidden | `http://127.0.0.1:5173,http://localhost:5173` | WS1 |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | WS3 | Service-account JSON path or raw JSON string for Firebase Admin | `credentials/firebase-service-account.json` | WS3 |
| `ORGANIZER_ALLOWLIST` | WS3 | Comma-separated verified organizer emails | `organizer@example.com` | WS3 |
| `UPLOAD_DIR` | WS6 | Local directory for generated QR images | `uploads/qrcodes` | WS6 |
| `RESEND_API_KEY` | WS6 | Resend API key | `re_placeholder_api_key` | WS6 |
| `RESEND_FROM` | WS6 | From address for ticket emails | `tickets@example.com` | WS6 |
| `APP_BASE_URL` | WS6 | Public base URL for ticket and event links | `http://127.0.0.1:5173` | WS6 |

### Frontend (`frontend/.env`)

| Variable | Required | Description | Example / Default | Consuming Workstream |
|---|---|---|---|---|
| `VITE_API_BASE_URL` | Yes | Base URL of the backend API | `http://localhost:8000` | WS1 |
| `VITE_FIREBASE_API_KEY` | WS3 | Firebase Web app API key (public config) | `placeholder-api-key` | WS3 |
| `VITE_FIREBASE_AUTH_DOMAIN` | WS3 | Firebase auth domain | `seminar-registration-dev.firebaseapp.com` | WS3 |
| `VITE_FIREBASE_PROJECT_ID` | WS3 | Firebase project ID | `seminar-registration-dev` | WS3 |
| `VITE_FIREBASE_APP_ID` | WS3 | Firebase Web app ID | `1:000000000000:web:0000000000000000` | WS3 |

---

## 6. Specification & Documentation

### Governance

- [Constitution](specs/constitution.md) — architectural axioms, security standards, and non-negotiables.
- [Tech Stack](specs/tech-stack.md) — ratified versions, layer boundaries, and tooling.
- [Roadmap](specs/roadmap.md) — milestones and workstreams.
- [Mission](specs/mission.md) — product scope and personas.
- [Living Record](specs/context.md) — implemented features, verification evidence, and handoffs.

### Feature suites

| Suite | Specification | Plan | Implementation | Task | Validation |
|---|---|---|---|---|---|
| [WS1 Foundation](specs/feature/2026-11-26-ws1-foundation/) | [spec](specs/feature/2026-11-26-ws1-foundation/specification.md) | [plan](specs/feature/2026-11-26-ws1-foundation/plan.md) | [impl](specs/feature/2026-11-26-ws1-foundation/implementation.md) | [task](specs/feature/2026-11-26-ws1-foundation/task.md) | [validate](specs/feature/2026-11-26-ws1-foundation/validation.md) |
| [Landing Page UI](specs/feature/2026-11-26-landing-page-ui/) | [spec](specs/feature/2026-11-26-landing-page-ui/specification.md) | [plan](specs/feature/2026-11-26-landing-page-ui/plan.md) | [impl](specs/feature/2026-11-26-landing-page-ui/implementation.md) | [task](specs/feature/2026-11-26-landing-page-ui/task.md) | [validate](specs/feature/2026-11-26-landing-page-ui/validation.md) |
| [WS2 Data Layer](specs/feature/2026-11-27-ws2-data-layer/) | [spec](specs/feature/2026-11-27-ws2-data-layer/specification.md) | [plan](specs/feature/2026-11-27-ws2-data-layer/plan.md) | [impl](specs/feature/2026-11-27-ws2-data-layer/implementation.md) | [task](specs/feature/2026-11-27-ws2-data-layer/task.md) | [validate](specs/feature/2026-11-27-ws2-data-layer/validation.md) |
| [WS3 Auth](specs/feature/2026-11-27-ws3-auth/) | [spec](specs/feature/2026-11-27-ws3-auth/specification.md) | [plan](specs/feature/2026-11-27-ws3-auth/plan.md) | [impl](specs/feature/2026-11-27-ws3-auth/implementation.md) | [task](specs/feature/2026-11-27-ws3-auth/task.md) | [validate](specs/feature/2026-11-27-ws3-auth/validation.md) |
| [App Shell & Dashboard](specs/feature/2026-11-27-app-shell-dashboard/) | [spec](specs/feature/2026-11-27-app-shell-dashboard/specification.md) | [plan](specs/feature/2026-11-27-app-shell-dashboard/plan.md) | [impl](specs/feature/2026-11-27-app-shell-dashboard/implementation.md) | [task](specs/feature/2026-11-27-app-shell-dashboard/task.md) | [validate](specs/feature/2026-11-27-app-shell-dashboard/validation.md) |
| [WS4 Organizer Events](specs/feature/2026-11-27-ws4-organizer-events/) | [spec](specs/feature/2026-11-27-ws4-organizer-events/specification.md) | [plan](specs/feature/2026-11-27-ws4-organizer-events/plan.md) | [impl](specs/feature/2026-11-27-ws4-organizer-events/implementation.md) | [task](specs/feature/2026-11-27-ws4-organizer-events/task.md) | [validate](specs/feature/2026-11-27-ws4-organizer-events/validation.md) |
| [WS5 Public Registration](specs/feature/2026-11-27-ws5-public-registration/) | [spec](specs/feature/2026-11-27-ws5-public-registration/specification.md) | [plan](specs/feature/2026-11-27-ws5-public-registration/plan.md) | [impl](specs/feature/2026-11-27-ws5-public-registration/implementation.md) | [task](specs/feature/2026-11-27-ws5-public-registration/task.md) | [validate](specs/feature/2026-11-27-ws5-public-registration/validation.md) |
| [WS6 QR & Email](specs/feature/2026-11-27-ws6-qr-email/) | [spec](specs/feature/2026-11-27-ws6-qr-email/specification.md) | [plan](specs/feature/2026-11-27-ws6-qr-email/plan.md) | [impl](specs/feature/2026-11-27-ws6-qr-email/implementation.md) | [task](specs/feature/2026-11-27-ws6-qr-email/task.md) | [validate](specs/feature/2026-11-27-ws6-qr-email/validation.md) |
| [WS7 Check-in](specs/feature/2026-11-28-ws7-check-in/) | [spec](specs/feature/2026-11-28-ws7-check-in/specification.md) | [plan](specs/feature/2026-11-28-ws7-check-in/plan.md) | [impl](specs/feature/2026-11-28-ws7-check-in/implementation.md) | [task](specs/feature/2026-11-28-ws7-check-in/task.md) | [validate](specs/feature/2026-11-28-ws7-check-in/validation.md) |
| [WS8 Quality Verification](specs/feature/2026-11-28-ws8-quality-verification/) | [spec](specs/feature/2026-11-28-ws8-quality-verification/specification.md) | [plan](specs/feature/2026-11-28-ws8-quality-verification/plan.md) | [impl](specs/feature/2026-11-28-ws8-quality-verification/implementation.md) | [task](specs/feature/2026-11-28-ws8-quality-verification/task.md) | [validate](specs/feature/2026-11-28-ws8-quality-verification/validation.md) |

---

## 7. Final Verification (WS8 / M1 Release Gate)

To execute the complete Milestone 1 quality gate:

### 7.1 Backend Invariant & Fresh Migration Gates

Run from `backend/`:

```powershell
cd backend

# 1. Run the critical invariant gate (capacity, duplicate registration, atomic check-in, owner masking)
.venv\Scripts\python -m pytest -m critical

# 2. Run the full backend test suite
.venv\Scripts\python -m pytest

# 3. Confirm single Alembic head revision is 001
.venv\Scripts\python -m alembic heads

# 4. Run the fresh MySQL migration and constraint gate (requires TEST_DATABASE_URL)
$env:TEST_DATABASE_URL = "mysql+pymysql://root:Beros_Oreo!23@127.0.0.1:3306/seminar_registration_test?charset=utf8mb4"
.venv\Scripts\python -m pytest tests/test_fresh_migration.py
```

### 7.2 Repository Secret Scanner & Frontend Quality Gates

Run from repository root:

```powershell
# 1. Secret hygiene scanner (scans tracked and untracked non-ignored files)
powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1

# 2. Frontend Vitest suite
npm.cmd --prefix frontend run test

# 3. Frontend ESLint
npm.cmd --prefix frontend run lint

# 4. Frontend TypeScript & Vite production build
npm.cmd --prefix frontend run build
```

Full consolidated verification evidence is recorded in [specs/verification/ws8-evidence.md](specs/verification/ws8-evidence.md).
