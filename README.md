# Seminar Registration System

A lightweight, robust seminar registration and ticketing system built with a **FastAPI** backend and a **React + TypeScript + Vite** frontend.

---

## 1. Prerequisites

Before getting started, make sure you have the following installed on your machine:

- **Python 3.14+**: Available on system PATH.
- **uv**: Fast Python package and environment manager (`pip install uv` or via standalone installer).
- **Node.js**: v20+ or v22+ (LTS recommended) and `npm`. On Windows, execute npm via `npm.cmd`.
- **MySQL Server 8.0+**: Configured with InnoDB and `utf8mb4` character set (required starting in WS2; WS1 tests run purely in-memory without a live MySQL server).

---

## 2. Backend Setup & Execution

All backend commands are executed from the `backend/` directory.

### Setup Virtual Environment & Dependencies

```powershell
cd backend
uv venv --python 3.14 .venv
uv pip install -r requirements-dev.txt --python .venv
```

### Environment Configuration

Copy the example configuration to `.env`:

```powershell
Copy-Item .env.example .env
```

Review and adjust variables in `.env` as needed. The default placeholders allow WS1 tests and health check endpoints to run immediately.

### Run Tests

Execute the pytest suite using Python within the virtual environment:

```powershell
.venv\Scripts\python -m pytest
```

### Verify Alembic Migrations

Verify that Alembic is configured with zero active revisions:

```powershell
.venv\Scripts\python -m alembic heads
```

### Start the Development Server

```powershell
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

Verify backend health at [http://localhost:8000/health](http://localhost:8000/health) (returns `{"status":"ok"}`). Interactive API documentation is available at [http://localhost:8000/docs](http://localhost:8000/docs).

---

## 3. Frontend Setup & Execution

All frontend commands are executed from the `frontend/` directory using `npm.cmd` on Windows.

### Install Dependencies

```powershell
cd frontend
npm.cmd install
```

### Environment Configuration

Copy the example configuration to `.env`:

```powershell
Copy-Item .env.example .env
```

The default `VITE_API_BASE_URL` points to `http://localhost:8000`.

### Run Tests (Vitest)

Run the frontend test suite:

```powershell
npm.cmd run test
```

### Code Quality (Linting)

Run ESLint across the frontend codebase:

```powershell
npm.cmd run lint
```

### Typecheck & Build

Run the TypeScript compiler and Vite production build:

```powershell
npm.cmd run build
```

### Start the Development Server

```powershell
npm.cmd run dev
```

The frontend will be available at [http://localhost:5173](http://localhost:5173). Available routes:
- `/`: Home page
- `/e/:slug`: Public event registration placeholder
- `*`: Not Found page

---

## 4. Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Required | Description | Example / Default | Consuming Workstream |
|---|---|---|---|---|
| `DATABASE_URL` | Yes | SQLAlchemy database connection string (MySQL 8 + PyMySQL) | `mysql+pymysql://app_user:secret@127.0.0.1:3306/seminar_registration?charset=utf8mb4` | WS1, WS2, WS8 |
| `TEST_DATABASE_URL` | Yes | Dedicated test database URL. **Must** end with `seminar_registration_test` | `mysql+pymysql://app_user:secret@127.0.0.1:3306/seminar_registration_test?charset=utf8mb4` | WS1, WS2 tests |
| `CORS_ORIGINS` | Yes | Comma-separated list of allowed origins (`http(s)://host[:port]`). Wildcard `*` is strictly forbidden. | `http://127.0.0.1:5173,http://localhost:5173` | WS1 |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | No | Path or raw JSON string for Firebase Admin SDK service account | `credentials/firebase-service-account.json` | WS3 |
| `ORGANIZER_ALLOWLIST` | No | Comma-separated list of organizer email addresses allowed to sign in | `organizer@example.com` | WS3 |
| `UPLOAD_DIR` | No | Local filesystem path for storing generated attendee QR code images | `uploads/qrcodes` | WS4 |
| `RESEND_API_KEY` | No | API key for Resend email delivery | `re_placeholder_api_key` | WS5 |
| `RESEND_FROM` | No | From email address for transactional ticket emails | `tickets@example.com` | WS5 |
| `APP_BASE_URL` | No | Public base URL used when constructing attendee ticket and event links | `http://127.0.0.1:5173` | WS5 |

### Frontend (`frontend/.env`)

| Variable | Required | Description | Example / Default |
|---|---|---|---|
| `VITE_API_BASE_URL` | Yes | Base URL of the backend API service | `http://localhost:8000` |

---

## 5. Specification & Documentation

The architecture and implementation specifications are versioned in `specs/`:

- [Constitution](specs/constitution.md): Core architectural axioms, security standards, and non-negotiables.
- [Tech Stack](specs/tech-stack.md): Ratified technology choices, pinned versions, and layer boundaries.
- [Roadmap](specs/roadmap.md): Milestone and workstream breakdown.
- [WS1 Foundation Feature Suite](specs/feature/2026-11-26-ws1-foundation/):
  - [Specification](specs/feature/2026-11-26-ws1-foundation/specification.md): User stories, functional and non-functional requirements.
  - [Plan](specs/feature/2026-11-26-ws1-foundation/plan.md): Day-by-day implementation breakdown.
  - [Implementation](specs/feature/2026-11-26-ws1-foundation/implementation.md): Technical architecture, error models, and file layout.
  - [Task Brief](specs/feature/2026-11-26-ws1-foundation/task.md): Workstream execution briefs.
  - [Validation](specs/feature/2026-11-26-ws1-foundation/validation.md): Automated test matrix, reference fixtures, and QA runbook.
