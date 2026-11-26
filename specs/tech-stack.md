# Tech Stack — Seminar Registration System

**Status:** Approved v1.0
**Ratified:** 2026-11-23

## Core stack matrix

| Layer | Technology | Version | Rationale |
|---|---|---|---|
| Frontend | React + TypeScript + Vite | 19.3.1 / 7.0.2 / 8.3.8 | Component reuse, typed API boundaries, fast dev server |
| Routing | React Router | 7.18.6 | Public event link + organizer pages |
| Styling | Vanilla CSS | — | Per original design; no UI framework dependency |
| Auth client | Firebase JS SDK | 13.4.0 | Google sign-in for organizers |
| Backend | Python + FastAPI + Uvicorn | 3.14.5 / 0.165.0 / 0.54.0 | Typed validation, fast API development |
| Config | pydantic-settings | 2.16.3 | Env-only configuration |
| Validation | Pydantic | 2.14.4 | Request/response schemas |
| Auth server | firebase-admin | 7.8.0 | ID token verification |
| ORM | SQLAlchemy | 2.1.9 | Relational mapping, transactions |
| Migrations | Alembic | 1.20.1 | Versioned schema |
| DB driver | PyMySQL | 1.2.4 | Pure Python — avoids C build issues on Python 3.14 |
| Database | MySQL | 8.0.46 | FKs, uniques, checks, transactions |
| QR | qrcode + Pillow | 8.2 / 13.0.0 | PNG generation |
| Email | Resend SDK | 2.55.0 | Simple API; inline CID images |
| Tests | pytest + httpx | 9.2.0 / latest | Service and API tests |
| Storage | FastAPI StaticFiles | — | Local `uploads/qr/` for M1 |
| Runtime | Windows dev → deployment TBD | — | Deployment target chosen in M2 |

## Layer boundaries

| Layer | Owns | Must not contain |
|---|---|---|
| **Routers** | HTTP methods, auth dependency, Pydantic schemas, status codes | SQL, business rules, transactions |
| **Services** | Business rules, capacity/duplicate/check-in logic, transactions, email orchestration | FastAPI `Request`/`Response`, HTTP status codes |
| **Repositories** | SQLAlchemy queries, row locks, persistence | HTTP, auth |
| **Models** | SQLAlchemy mappings, constraints | Business rules |
| **Schemas** | Pydantic request/response types | Persistence logic |
| **Frontend API** | Typed fetch wrappers, error mapping | Business rules |
| **Frontend auth** | Firebase setup, protected routes | Secrets |

## External services

- **Firebase Auth** — Google provider, organizer only. Backend verifies ID tokens with a service account from env.
- **Resend** — transactional ticket email; verified domain required for real recipients; console fallback without a key.
- **Local disk** — QR PNGs; persistent volume required in deployment.

## Rejected alternatives & forbidden patterns

| Rejected | Why |
|---|---|
| Firestore / NoSQL | Relational integrity (FKs, uniqueness) is central to this design |
| Full Firebase serverless (Cloud Functions) | Wanted the Python service layer and testability |
| MySQL-native password auth | Firebase Auth removes password/session handling |
| SendGrid / Gmail API / raw SMTP | Resend is simpler and supports inline CID images; console fallback for dev |
| `mysqlclient` | C-extension risk on Python 3.14; PyMySQL is pure Python |
| Create React App | Deprecated; Vite is the current baseline |
| Docker, Redis, queues, caching in M1 | Unnecessary at 100-attendee scale |
| `create_all` for schema | Alembic is the only schema authority |
| Camera scanning in M1 | Deferred to M2 (manual/scanner input suffices) |

**Forbidden:** secrets in git; Firebase tokens in MySQL; returning a QR on duplicate registration; `any` at API type boundaries; raw SQL string interpolation; business logic in routers; trusting client-supplied identity.

## Environment & tooling notes

- Python: create the venv with `uv venv --python 3.14 .venv` and install with
  `uv pip install -r requirements-dev.txt --python .venv`. Run tools via
  `.venv\Scripts\python -m <tool>`. `uv sync` is not used (deps live in pinned requirements files).
- npm: `npm.ps1` is blocked by execution policy — use `npm.cmd` or set `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- MySQL client: add `C:\Program Files\MySQL\MySQL Server 8.0\bin` to PATH.
- Commit lockfiles (`package-lock.json`, pinned Python requirements).
- `.env.example` documents every variable; `.env` is gitignored.

## Deployment constraints (M1 readiness)

Single backend instance; persistent uploads directory; env-driven config; HTTPS; restricted CORS; logs without secrets or full PII. If the chosen M2 platform has ephemeral storage, QR files move to object storage behind a storage abstraction.
