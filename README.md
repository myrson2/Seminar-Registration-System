# Seminar Registration System

> **A high-integrity seminar registration, QR ticketing, and door check-in system enforcing pessimistic concurrency locks, relational data integrity, IDOR-masked ownership, and atomic check-in — delivered through Milestone 1 (local demo, deployment-ready by configuration).**

![Milestone](https://img.shields.io/badge/Milestone_1-Complete_(WS1–WS10)-166534)
![Python](https://img.shields.io/badge/Python-3.14-blue?logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-0.165-009688?logo=fastapi)
![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript)
![MySQL](https://img.shields.io/badge/MySQL-8.0_InnoDB-4479A1?logo=mysql)
![Alembic](https://img.shields.io/badge/Alembic-1.20-red)
![Firebase](https://img.shields.io/badge/Firebase_Auth-Google_SSO-FFCA28?logo=firebase)

---

## 1. Problem, Milestone 1 Scope & Engineering Goals

Small seminars typically rely on ad-hoc forms and spreadsheets, causing duplicate entries, oversold seats under concurrent submissions, leaky organizer controls, and unreliable door check-in.

**Current Status — Milestone 1 Complete (WS1–WS10):** The full local organizer → public attendee → QR/email ticket → door check-in lifecycle and enterprise-minimal UI refinement are implemented and verified. Production hosting, camera QR scanning, and rate limiting are intentionally scoped to Milestone 2.

### Engineering Guarantees Delivered in M1

- **Zero-Overbooking Concurrency Control:** Public registration evaluates event open status and capacity inside a database transaction holding a pessimistic row lock (`SELECT ... FOR UPDATE`) with a savepoint-guarded composite unique key `(event_id, email)`.
- **Atomic Single-Transition Check-In:** Door check-in executes a conditional update (`UPDATE registrations SET checked_in_at = :now WHERE id = :id AND checked_in_at IS NULL`) and inspects affected rowcount, ensuring repeat or simultaneous scans return `already_checked_in`.
- **IDOR Prevention by 404 Masking:** Organizer identity is derived strictly from server-verified Firebase ID token claims (`uid`) gated by `ORGANIZER_ALLOWLIST`. Non-owned events and registrations return masked `404 Not Found` rather than `403 Forbidden`.
- **Fail-Safe Asynchronous Ticket Delivery:** QR PNG generation (opaque UUID4 payload, zero PII) and Resend inline-CID email delivery run in post-commit `BackgroundTasks`. Missing API keys fall back to console logging (`email_status = "skipped"`), and provider failures never roll back a registration.
- **Enterprise-Minimal, Framework-Free Frontend (WS9–WS10):** Tokenized vanilla CSS (`#F8FAFC` / `#0F172A` / `#0369A1` 50/30/20 hierarchy), zero inline styles, strict anonymous `PublicShell` isolation, row-isolated pending states (`disabled` + `aria-busy`), locked inputs on closed/full events, and full keyboard/screen-reader error linkage.

---

## 2. System Architecture

```text
┌────────────────────────────────────────────────────────────────────────┐
│                          Clients / Browsers                            │
│  ┌──────────────────────────────┐    ┌──────────────────────────────┐  │
│  │  Public Attendees (/e/:slug) │    │  Organizers (/events, ...)   │  │
│  │  (Anonymous PublicShell)     │    │  (AppShell + Google SSO)     │  │
│  └──────────────┬───────────────┘    └──────────────┬───────────────┘  │
└─────────────────┼───────────────────────────────────┼──────────────────┘
                  │ Anonymous GET / POST              │ Bearer ID Token
                  ▼                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                    FastAPI Transport Layer (app/api/)                  │
│  ┌──────────────────────────────┐    ┌──────────────────────────────┐  │
│  │  public.py                   │    │  auth.py / events.py         │  │
│  │  (Pydantic normalization)    │    │  (get_current_organizer)     │  │
│  └──────────────┬───────────────┘    └──────────────┬───────────────┘  │
└─────────────────┼───────────────────────────────────┼──────────────────┘
                  │                                   │ Server-Side Verify
                  │                                   ▼
                  │                        ┌──────────────────────┐
                  │                        │ Firebase Admin SDK   │
                  │                        │ + Allowlist Check    │
                  │                        └──────────┬───────────┘
                  ▼                                   │
┌─────────────────────────────────────────────────────▼──────────────────┐
│                     Service Layer (app/services/)                      │
│     (Domain Rules, Transaction Boundaries, Post-Commit QR Dispatch)    │
│  ┌──────────────────────────────┐    ┌──────────────────────────────┐  │
│  │  Registration & Event Svcs   │    │  Check-In Service            │  │
│  └──────────────┬───────────────┘    └──────────────┬───────────────┘  │
└─────────────────┼───────────────────────────────────┼──────────────────┘
                  │                                   │
          ┌───────┴────────┐                          │ Conditional Atomic UPDATE
          ▼                ▼                          ▼
   ┌─────────────┐  ┌─────────────┐            ┌────────────────────────┐
   │ Background  │  │ Repository  │───────────▶│   MySQL 8.0 (InnoDB)   │
   │ QR PNG +    │  │ (Row Locks) │            │ - FOR UPDATE locks     │
   │ Resend Task │  └─────────────┘            │ - (event, email) UK    │
   └─────────────┘                             │ - ON DELETE CASCADE    │
                                               │ - CHECK (capacity > 0) │
                                               └────────────────────────┘
```

### Layer Responsibilities

- **API / Transport (`backend/app/api/`):** HTTP routing (`auth.py`, `events.py`, `public.py`, `health.py`), standardized `{ "code", "message" }` error envelope (`errors.py`), Pydantic `mode="before"` input normalization, and the shared `get_current_organizer` auth dependency.
- **Service Layer (`backend/app/services/`):** Pure domain rules, transaction boundaries, capacity-floor validation (`409 capacity_below_registration_count`), duplicate/closed/full check ordering, and post-commit `ticket_delivery` orchestration.
- **Persistence (`backend/app/repositories/`, `backend/app/models/`):** SQLAlchemy 2.1 ORM models, MySQL 8.0 InnoDB constraints, `SELECT ... FOR UPDATE` row locks, and atomic `claim_check_in` updates. Schema changes are exclusively managed by Alembic (`migrations/`).
- **Gateways (`backend/app/gateways/`):** Resend SDK integration with base64 inline CID QR attachments and automatic console fallback when `RESEND_API_KEY` is unconfigured.
- **Frontend SPA (`frontend/src/`):** React 19.3 + TypeScript 7.0 + Vite 8.4 + React Router 8.5 with memory-only Firebase ID tokens (`context/AuthContext.tsx`), typed API wrappers (`api/`), single-stylesheet tokenized CSS (`index.css`), and 7 routes (`/` landing, `/login`, `/events`, `/events/new`, `/events/:eventId/attendees`, `/events/:eventId/check-in`, `/e/:slug`).

---

## 3. Key Architectural Decisions & Trade-Offs

1. **Pessimistic Row-Level Locking (`FOR UPDATE`) over Optimistic Concurrency**
   - **Decision:** Public registration acquires an exclusive row lock on the target event inside a transaction and relies on a DB unique constraint `(event_id, email)` caught via nested savepoint.
   - **Why:** Prevents overbooking race windows and retry churn when capacity approaches 100% without adding Redis or distributed lock infrastructure at M1 seminar scale.
   - **Trade-off:** Serializes concurrent writes per event row for a few milliseconds; ideal for 100-attendee seminars.

2. **Conditional Atomic Check-In (`WHERE checked_in_at IS NULL`) over Read-Check-Write**
   - **Decision:** Check-in executes a single conditional `UPDATE` with `synchronize_session=False` and inspects `rowcount` (`1` → `checked_in`, `0` → `already_checked_in`).
   - **Why:** Eliminates double check-ins when multiple door scanners read the same QR simultaneously.
   - **Trade-off:** Attendee scalars are extracted before commit to prevent post-commit SQLAlchemy lazy-load queries.

3. **404 Ownership Masking & Server-Derived Identity over 403 Forbidden**
   - **Decision:** All organizer endpoints scope queries to `organizer_id` derived from verified Firebase claims (`uid`) and return `404` for non-owned IDs.
   - **Why:** Prevents IDOR enumeration and horizontal privilege escalation.
   - **Trade-off:** Slightly less explicit client error diagnostics during local debugging, intentionally traded for security hygiene.

4. **Decoupled Asynchronous Ticket Delivery over Synchronous SMTP/API**
   - **Decision:** QR PNG generation and Resend dispatch run in FastAPI `BackgroundTasks` after DB commit; failures record `email_status = "failed"` (or `"skipped"` without a key) and remain resendable from the attendee roster.
   - **Why:** MySQL is the single source of truth; third-party email latency or outages never abort a confirmed registration.
   - **Trade-off:** Attendee receipts return `201` with `email_status = "pending"` immediately while delivery completes out-of-band.

5. **Tokenized Vanilla CSS & Pure Python DB Driver (`PyMySQL`) over Heavyweight Dependencies**
   - **Decision:** Frontend uses one tokenized `index.css` (58 `:root` custom properties, zero UI frameworks or `jsdom`); backend uses pure-Python `PyMySQL`.
   - **Why:** Zero C-extension build friction on Python 3.14 and zero framework/CSS bloat while keeping full Vitest SSR + seam testability (`119/119` tests in ~1s).

---

## 4. Quickstart (Local Development — Milestone 1)

### Prerequisites
- **uv 0.12+** (provisions **Python 3.14**)
- **Node.js 24+ / npm 11+** (use `npm.cmd` on Windows)
- **MySQL Server 8.0+** (InnoDB, `utf8mb4`)

### 4.1 Provision Local MySQL Databases (One-Time)

```sql
CREATE DATABASE seminar_registration CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE seminar_registration_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 4.2 Start Backend (`backend/`)

```powershell
cd backend

# 1. Create environment and install pinned dependencies
uv venv --python 3.14 .venv
uv pip install -r requirements-dev.txt --python .venv

# 2. Configure env (synced with .env.example) and run Alembic migrations
Copy-Item .env.example .env
.venv\Scripts\python -m alembic upgrade head

# 3. Start API server
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

> **Health:** [http://localhost:8000/health](http://localhost:8000/health) · **Swagger UI:** [http://localhost:8000/docs](http://localhost:8000/docs)
>
> **Auth & Email Note:** Set `FIREBASE_SERVICE_ACCOUNT_JSON` (path outside git or under gitignored `backend/credentials/`) and `ORGANIZER_ALLOWLIST` in `backend/.env`, plus Firebase Web config in `frontend/.env`, for live Google sign-in. Leaving `RESEND_API_KEY` as placeholder runs safely in console-fallback mode (`email_status = "skipped"`).

### 4.3 Start Frontend (`frontend/`)

```powershell
cd frontend

# 1. Install dependencies
npm.cmd install

# 2. Configure env (synced with .env.example)
Copy-Item .env.example .env

# 3. Start Vite dev server (proxies /static QR assets to :8000)
npm.cmd run dev
```

> **Frontend App:** [http://localhost:5173](http://localhost:5173)

---

## 5. Running Tests & Milestone 1 Quality Gates

Run backend gates from `backend/` and repository/frontend gates from the repository root:

```powershell
# 1. Backend critical invariant gate (capacity lock, duplicate block, atomic check-in, 404 masking)
cd backend
.venv\Scripts\python -m pytest -m critical

# 2. Full backend suite & single Alembic head check
.venv\Scripts\python -m pytest
.venv\Scripts\python -m alembic heads

# 3. Fresh MySQL schema migration & constraint gate (requires TEST_DATABASE_URL)
$env:TEST_DATABASE_URL = "mysql+pymysql://app_user:change_me@127.0.0.1:3306/seminar_registration_test?charset=utf8mb4"
.venv\Scripts\python -m pytest tests/test_fresh_migration.py

# 4. Repository secret hygiene scanner (from repo root)
cd ..
powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1

# 5. Frontend Vitest suite (119 tests), zero-warning ESLint, and production build
npm.cmd --prefix frontend run test
npm.cmd --prefix frontend run lint -- --max-warnings 0
npm.cmd --prefix frontend run build
```

Consolidated M1 verification evidence is recorded in [specs/verification/ws8-evidence.md](specs/verification/ws8-evidence.md).

---

## 6. Project Structure

```text
├── backend/
│   ├── app/
│   │   ├── api/                 # auth.py, events.py, public.py, health.py, errors.py
│   │   ├── core/                # Pydantic settings, Firebase verification, QR/slug helpers
│   │   ├── db/                  # SQLAlchemy engine, session factory, Base
│   │   ├── gateways/            # Resend email gateway + console fallback
│   │   ├── models/              # Organizer, Event, Registration ORM models & constraints
│   │   ├── repositories/        # FOR UPDATE locks, owner-scoped queries, atomic check-in
│   │   ├── schemas/             # Strict Pydantic request/response contracts
│   │   ├── services/            # Event, registration, check-in, and ticket delivery services
│   │   └── main.py              # FastAPI app factory, CORS, StaticFiles QR mount
│   ├── migrations/              # Alembic versioned schema (head: 001_initial_schema)
│   ├── tests/                   # Pytest unit, API, concurrency, and fresh-migration suites
│   ├── .env.example             # Complete backend environment template
│   ├── requirements.txt         # Pinned runtime dependencies
│   └── requirements-dev.txt     # Pinned test & dev dependencies
├── frontend/
│   ├── src/
│   │   ├── api/                 # Typed fetch wrappers (client.ts, events.ts, public.ts)
│   │   ├── components/          # AppShell, PublicShell, HeroOverride, ProtectedRoute, Header/Footer
│   │   ├── context/             # AuthContext (memory-only Firebase ID token storage)
│   │   ├── lib/                 # Firebase initialization & API client helpers
│   │   ├── routes/              # Landing, Login, Dashboard, CreateEvent, Attendees, CheckIn, PublicEvent
│   │   ├── index.css            # Single tokenized vanilla stylesheet (50/30/20 palette)
│   │   └── styles.test.ts       # Frozen token, selector, a11y, and zero-inline-style tests
│   ├── .env.example             # Complete frontend environment template
│   ├── package.json             # Pinned frontend dependencies
│   └── vite.config.ts           # Vite 8 bundler config & /static dev proxy
├── scripts/
│   └── verify-secrets.ps1       # Automated secret hygiene scanner
└── specs/
    ├── constitution.md          # Non-negotiable architectural & security axioms
    ├── tech-stack.md            # Ratified stack matrix & layer boundaries
    ├── roadmap.md               # M1 (complete), M2, and M3 milestone plan
    ├── mission.md               # Product scope, personas, and KPIs
    ├── context.md               # Living record of implemented M1 workstreams
    ├── verification/            # Consolidated release-gate evidence (ws8-evidence.md)
    └── feature/                 # Five-file spec suites for WS1–WS10
```

---

## 7. Milestone Boundary & Roadmap (Deferred Beyond M1)

Milestone 1 intentionally delivers a single-instance local demo that is deployment-ready by configuration. The following capabilities are deferred by design per [specs/roadmap.md](specs/roadmap.md):

### Milestone 2 — Deployment & Operational Hardening
- [ ] **Production Hosting & Persistence:** Provision managed MySQL, HTTPS, restricted production CORS, and persistent volume or object storage (S3/GCS) for QR PNGs.
- [ ] **In-Browser Camera QR Scanning:** Add live camera barcode decoding to `/events/:eventId/check-in` (M1 supports USB/Bluetooth scanners and manual token entry).
- [ ] **Public Registration Rate Limiting:** Add sliding-window rate limiting on `POST /api/public/events/{slug}/registrations`.
- [ ] **Timezone Localization:** Move from M1 single-timezone naive `DATETIME` storage to explicit timezone-aware display.
- [ ] **Delivery & Error Observability:** Verify Resend sending domain, add structured logging, and track delivery telemetry.

### Milestone 3 — Expansion
- [ ] Multi-organizer / multi-tenant administration, ticket cancellations & waitlists, attendance analytics, signed/expiring QR tokens, and calendar invites.

---

## 8. Governance & Specification Triad

Every Milestone 1 workstream is governed by a five-file specification suite (`specification.md`, `plan.md`, `implementation.md`, `task.md`, `validation.md`):

- **[Constitution](specs/constitution.md)** — Axioms 1–8, security invariants (`S1`–`S12`), data standards (`D1`–`D11`), and API error semantics.
- **[Tech Stack](specs/tech-stack.md)** — Ratified versions, layer boundaries, and rejected alternatives.
- **[Roadmap](specs/roadmap.md)** & **[Mission](specs/mission.md)** — Phased milestones (M1–M3) and success KPIs.
- **[Living Context](specs/context.md)** & **[WS8 Evidence](specs/verification/ws8-evidence.md)** — Implemented inventory and verification proof.
- **[Feature Suites (`specs/feature/`)](specs/feature/)** — Complete specs covering WS1 Foundation through WS8 Quality Gates, plus WS9 Frontend UI Polish and WS10 Enterprise Minimal UI Redesign.
