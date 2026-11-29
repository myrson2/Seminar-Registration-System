# Seminar Registration System

> **A high-integrity event ticketing and registration engine enforcing pessimistic concurrency locks, relational data integrity, IDOR-masked ownership, and atomic door check-in.**

![Python](https://img.shields.io/badge/Python-3.14-blue?logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-0.165-009688?logo=fastapi)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript)
![MySQL](https://img.shields.io/badge/MySQL-8.0_InnoDB-4479A1?logo=mysql)
![Alembic](https://img.shields.io/badge/Alembic-1.20-red)
![Firebase](https://img.shields.io/badge/Firebase_Auth-Google_SSO-FFCA28?logo=firebase)

---

## 1. Problem & Engineering Goals

Standard event registration workflows and beginner CRUD backends typically suffer from race conditions during registration bursts, duplicate registrations polluting rosters, leaky authorization boundaries, and check-in collisions across multi-device door scanners. 

This system was engineered around production backend constraints:

- **Strict Zero-Overbooking Guarantees:** When an event is nearing capacity, simultaneous requests must not oversell. Registration is bounded by transactional pessimistic row locks (`SELECT ... FOR UPDATE`), serializing capacity checks inside database savepoints.
- **Atomic Single-Transition Door Check-In:** High-speed door scanners run concurrently on multiple devices. Ticket check-in uses conditional atomic updates (`UPDATE ... WHERE checked_in_at IS NULL`) with rowcount inspection, preventing race conditions or duplicate check-in badges.
- **Defensive IDOR Prevention by Masking:** To prevent enumeration of organizer resources, non-owned event queries return masked `404 Not Found` rather than `403 Forbidden`. Organizer identity is derived strictly from verified Firebase token claims (`uid`), never from request bodies.
- **Fail-Safe Asynchronous Ticket Delivery:** Registrations succeed immediately even during external provider latency or outages. QR generation and Resend email delivery execute in decoupled background tasks without rolling back database transactions.
- **Strict Separation of Concerns:** Attendees remain anonymous (no accounts, no passwords); organizers authenticate via Google OAuth. Attendees receive a tamper-resistant UUID4 bearer token with zero PII encoded into the QR payload.

---

## 2. System Architecture

```text
┌────────────────────────────────────────────────────────────────────────┐
│                          Clients / Browsers                            │
│  ┌──────────────────────────────┐    ┌──────────────────────────────┐  │
│  │   Public Attendees (/e/:slug)│    │   Organizers (/events)       │  │
│  └──────────────┬───────────────┘    └──────────────┬───────────────┘  │
└─────────────────┼───────────────────────────────────┼──────────────────┘
                  │ Anonymous POST / GET              │ Bearer ID Token (Google)
                  ▼                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        FastAPI Transport Layer                         │
│  ┌──────────────────────────────┐    ┌──────────────────────────────┐  │
│  │   Public Routers             │    │   Protected Routers          │  │
│  │   (Pydantic normalization)   │    │   (get_current_organizer)    │  │
│  └──────────────┬───────────────┘    └──────────────┬───────────────┘  │
└─────────────────┼───────────────────────────────────┼──────────────────┘
                  │                                   │ Token Verification
                  │                                   ▼
                  │                        ┌──────────────────────┐
                  │                        │ Firebase Admin SDK   │
                  │                        └──────────────────────┘
                  ▼                                   │
┌─────────────────────────────────────────────────────▼──────────────────┐
│                             Service Layer                              │
│       (Domain Rules, Transaction Boundaries, QR & Ticket Dispatch)     │
│  ┌──────────────────────────────┐    ┌──────────────────────────────┐  │
│  │   Registration Service       │    │   Check-In Service           │  │
│  └──────────────┬───────────────┘    └──────────────┬───────────────┘  │
└─────────────────┼───────────────────────────────────┼──────────────────┘
                  │                                   │
          ┌───────┴────────┐                          │ Conditional Atomic UPDATE
          ▼                ▼                          ▼
   ┌─────────────┐  ┌─────────────┐            ┌────────────────────────┐
   │ Background  │  │ Repository  │───────────▶│   MySQL 8.0 (InnoDB)   │
   │ QR & Resend │  │ (Row Locks) │            │ - FOR UPDATE locks     │
   │ Email Task  │  └─────────────┘            │ - (event, email) UK    │
   └─────────────┘                             │ - ON DELETE CASCADE    │
                                               │ - CHECK (capacity > 0) │
                                               └────────────────────────┘
```

### Layer Responsibilities

* **Transport & API Layer (`backend/app/api/`):** Request deserialization, schema sanitization (`RegistrationCreate` with `extra="forbid"` and mode="before" trimming), centralized JSON error envelopes (`{"code": "...", "message": "..."}`), and declarative dependency injection (`get_current_organizer`).
* **Service Layer (`backend/app/services/`):** Pure domain logic, capacity floor verification (`D8`), duplicate email pre-checks, check-in validation, and post-commit background delivery dispatch (`ticket_delivery`). Routers never contain raw SQL.
* **Persistence Layer (`backend/app/repositories/`, `backend/app/models/`):** Encapsulated SQLAlchemy 2.0 queries, row-level locks (`SELECT ... FOR UPDATE`), atomic `claim_check_in` single-transition updates, and declarative ORM models.
* **External Gateways (`backend/app/gateways/`):** Email dispatch via Resend SDK with inline CID image embedding and graceful fallback to console logging when unconfigured (`email_status = "skipped"`).
* **Frontend SPA (`frontend/src/`):** React 19 + TypeScript 5.9 + Vite shell with zero UI framework bloat, modular CSS, typed API wrappers, memory-only auth token storage, and dedicated attendee check-in scanner interface.

---

## 3. Key Architectural Decisions & Trade-Offs

1. **Pessimistic Row-Level Locking (`FOR UPDATE`) over Optimistic Retries**
   * **Decision:** Public registration checks event status and evaluates capacity limits inside an explicit transaction holding an exclusive row lock (`SELECT ... FOR UPDATE`), paired with an in-engine composite unique constraint `(event_id, email)`.
   * **Why:** Optimistic concurrency (e.g., version columns) leads to high failure rates and retry storms when an event nears sold-out capacity. Pessimistic locking serializes the critical threshold without race conditions or overbooking.
   * **Trade-off:** Holds an exclusive database row lock for a few milliseconds per registration; optimal for localized registration bursts up to thousands of attendees without introducing Redis or distributed lock managers.

2. **Conditional Atomic State Transitions for Check-In (`WHERE checked_in_at IS NULL`)**
   * **Decision:** Door check-in executes `UPDATE registrations SET checked_in_at = :now WHERE id = :id AND checked_in_at IS NULL` with `synchronize_session=False` and inspects the affected rowcount.
   * **Why:** Eliminates read-then-write race conditions when multiple staff members scan the same attendee QR code simultaneously across separate door scanners. Guarantees exactly-once check-in transitions.
   * **Trade-off:** Pre-commit attendee scalars must be loaded before committing to avoid SQLAlchemy post-commit lazy-load re-queries.

3. **IDOR Mitigation via 404 Masking & Token-Derived Identity (over 403 Forbidden)**
   * **Decision:** Organizer identity is strictly extracted from verified Firebase ID token claims (`uid`). Query filters enforce `WHERE organizer_id = :current_user_id`. Non-owned resources return masked `404 Not Found` rather than `403 Forbidden`.
   * **Why:** Prevents malicious actors or competitor organizers from identifying valid event IDs or discovering whether an event belongs to another organizer.
   * **Trade-off:** Slightly less verbose debugging during development, but provides complete immunity against horizontal privilege escalation and IDOR enumeration.

4. **Decoupled Asynchronous Email Delivery with Graceful Degradation**
   * **Decision:** Post-commit FastAPI `BackgroundTasks` handle QR generation and Resend email dispatch. Email failures or unconfigured credentials mark `email_status = "failed"` or `"skipped"` without rolling back the registration transaction.
   * **Why:** External API latency, rate limits, or transient provider outages must never abort a confirmed registration or block attendee HTTP responses. MySQL remains the single source of truth; email is purely delivery.
   * **Trade-off:** Delivery is asynchronous; the attendee receives an immediate `201 Created` receipt with `email_status = "pending"`, and organizers have a dedicated one-click resend endpoint.

5. **Pure Python DB Driver (`PyMySQL`) over C-Extensions (`mysqlclient`)**
   * **Decision:** Standardized on `mysql+pymysql` driver under SQLAlchemy 2.0.
   * **Why:** Guarantees reliable cross-platform builds and deterministic CI/CD environments across modern Python versions (3.14) without requiring local C compilers or native MySQL client headers.

---

## 4. Quickstart (Local Development)

### 4.1 Prerequisites
- **uv 0.12+** (Python package & environment manager)
- **Node.js 24+ & npm 11+**
- **MySQL Server 8.0+** running locally with InnoDB and `utf8mb4`

### 4.2 Start Backend in 3 Commands

```powershell
cd backend

# 1. Create virtualenv and install pinned dependencies
uv venv --python 3.14 .venv
uv pip install -r requirements-dev.txt --python .venv

# 2. Configure environment and apply database migrations
Copy-Item .env.example .env
.venv\Scripts\python -m alembic upgrade head

# 3. Start development server
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```
> **Backend Health:** [http://localhost:8000/health](http://localhost:8000/health) | **OpenAPI Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)

### 4.3 Start Frontend in 3 Commands

```powershell
cd frontend

# 1. Install dependencies
npm.cmd install

# 2. Configure environment
Copy-Item .env.example .env

# 3. Start development server
npm.cmd run dev
```
> **Frontend App:** [http://localhost:5173](http://localhost:5173)

---

## 5. Running Tests & Quality Verification

This repository enforces strict automated quality gates (Milestone 1 Release Gate) validating business invariants, schema integrity, and security hygiene:

```powershell
# 1. Run critical invariant gate (concurrency locks, duplicate registrations, atomic check-in, IDOR masking)
cd backend
.venv\Scripts\python -m pytest -m critical

# 2. Run full backend test suite
.venv\Scripts\python -m pytest

# 3. Verify fresh MySQL migration and schema constraint gate
$env:TEST_DATABASE_URL = "mysql+pymysql://app_user:change_me@127.0.0.1:3306/seminar_registration_test?charset=utf8mb4"
.venv\Scripts\python -m pytest tests/test_fresh_migration.py

# 4. Run automated secret hygiene scanner (from repository root)
cd ..
powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1

# 5. Run frontend test suite, linter, and production build
npm.cmd --prefix frontend run test
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
```

Full consolidated verification evidence is recorded in [specs/verification/ws8-evidence.md](specs/verification/ws8-evidence.md).

---

## 6. Project Structure

```text
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── dependencies/    # Firebase Auth token verification & organizer upsert
│   │   │   └── routes/          # Versioned REST endpoints (public, events, check-in)
│   │   ├── core/                # Pydantic settings, error envelope, security validators
│   │   ├── db/                  # SQLAlchemy engine, session factory, Base model
│   │   ├── gateways/            # External Resend email integration
│   │   ├── models/              # Declarative SQLAlchemy ORM models & table constraints
│   │   ├── repositories/        # SQL queries, row-locking (FOR UPDATE), and atomic claims
│   │   ├── schemas/             # Strict Pydantic contracts & input normalization
│   │   └── services/            # Pure domain logic & background task dispatchers
│   ├── migrations/              # Alembic version-controlled database migrations
│   ├── tests/                   # Pytest suites (unit, API, concurrency, invariant gates)
│   ├── requirements.txt         # Pinned runtime dependencies
│   └── requirements-dev.txt     # Pinned test & development tooling
├── frontend/
│   ├── src/
│   │   ├── api/                 # Typed fetch wrappers & error mapping
│   │   ├── components/          # Reusable UI components (AppShell, Modal, Cards)
│   │   ├── context/             # React AuthContext (memory-only token storage)
│   │   ├── pages/               # Dashboard, Event Creation, Public Registration, Check-in
│   │   └── routes/              # Client-side router registry & ProtectedRoute guards
│   ├── package.json             # Pinned frontend dependencies
│   └── vite.config.ts           # Vite bundler configuration & dev proxy
├── scripts/
│   └── verify-secrets.ps1       # Automated secret scanner (blocking leaked credentials)
└── specs/                       # Architectural governance & feature specification triad
    ├── constitution.md          # Non-negotiable architectural axioms & security standards
    ├── tech-stack.md            # Ratified technology matrix & forbidden patterns
    ├── roadmap.md               # Milestone delivery plan
    ├── context.md               # Living record of implemented features & invariants
    └── feature/                 # Workstream specifications, plans, and validation suites
```

---

## 7. Known Limitations & Engineering Roadmap

Documenting intentional technical boundaries and production evolution:

* [ ] **Distributed Rate Limiting:** Add sliding-window Redis rate limiting on `/api/public/events/{slug}/registrations` to mitigate denial-of-inventory registration floods.
* [ ] **Cloud Object Storage:** Transition QR code persistence from local disk (`uploads/qrcodes/`) to S3 / Google Cloud Storage with presigned URLs before horizontal multi-instance container deployment.
* [ ] **In-Browser Camera Scanning:** Support live camera video stream decoding (Barcode Detection API / ZXing) on the check-in dashboard (currently supports physical USB/Bluetooth handheld barcode scanners and keyboard entry).
* [ ] **Timezone Localization:** Transition from local naive `DATETIME` storage to explicit UTC timestamps with client IANA timezone rendering.
* [ ] **Real-Time Check-In WebSockets:** Stream live door attendance metrics to the organizer dashboard via Server-Sent Events (SSE) or WebSockets.

---

## 8. Governance & Specification Triad

This project follows strict engineering governance. Architectural changes, schema migrations, and invariant tests are bound to the specification suites:

- **[Constitution](specs/constitution.md):** Non-negotiable architectural axioms, security standards, and definition of done.
- **[Tech Stack Matrix](specs/tech-stack.md):** Ratified versions, layer boundaries, and rejected alternatives.
- **[Living Record / Context](specs/context.md):** Full implementation inventory and verification log.
- **[Feature Specification Suites](specs/feature/):** Five-file spec suites (`specification.md`, `plan.md`, `implementation.md`, `task.md`, `validation.md`) covering every workstream from Foundation (WS1) through Quality Gates (WS8).
