# WS1 Foundation — Specification

**Feature folder:** `specs/feature/2026-11-26-ws1-foundation/`
**Milestone:** M1 — Workstream WS1 (Foundation)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

> First suite in the repository. Per the feature-spec-triad skill, this suite is the **canonical example** for WS2–WS8.

## 1. Context & Motivation

M1 delivers the full organizer → attendee → check-in lifecycle ([mission](../../mission.md)). The repository currently contains only governance documents. WS1 creates the runnable skeleton every later workstream builds on: a FastAPI backend, a Vite/React frontend, env-only configuration, a uniform error contract, CORS, and migration tooling — with no business features ([roadmap](../../roadmap.md) WS1).

Getting cross-cutting concerns right once (error shape §5, CORS S9, config §8, Alembic D7) means WS2–WS8 inherit them instead of re-deciding them per endpoint.

## 2. Approaches Considered & Decision

| Approach | Summary | Verdict |
|---|---|---|
| **A. App factory + centralized handlers** | `create_app(settings)` builds the app; one module registers all exception handlers and CORS; settings injected | **SELECTED** — testable without env files, one place for §5 semantics, matches router/service layer split |
| B. Module-level `app` + per-router `try/except` | Each router formats its own errors | Rejected — error shape drifts across endpoints; violates "no business logic in routers" |
| C. Monorepo tooling (docker-compose, Turborepo, workspaces) | Unified orchestration | Rejected — Axiom 5 forbids Docker/premature abstraction in M1 |

**Toolchain decision:** `uv venv` + `uv pip install -r requirements-dev.txt`, run via `.venv\Scripts\python -m …`. Rejected: `py -m venv` (the `py` launcher is unreliable on the dev machine) and `uv sync` (requires `[project]` dependencies, conflicting with pinned `requirements*.txt`). `specs/tech-stack.md` is amended accordingly.

## 3. Goals, Non-goals, Anti-goals

**Goals**
- Backend boots with `uvicorn` and serves `GET /health`.
- Every error response from day one uses `{code, message}` (422 adds `details`).
- CORS origins come only from `CORS_ORIGINS`.
- Alembic is configured, reads `DATABASE_URL`, and contains zero revisions.
- A test-database guard exists and is unit-tested.
- Frontend scaffold builds, lints, and has one API-client test.
- A newcomer can set up both apps from the README alone.

**Non-goals (later workstreams)**
- Database tables and the first migration (WS2).
- Firebase login, protected routes, `get_current_organizer`, allowlist (WS3).
- `/health/db` dependency check (WS8/M2, only if needed).
- Running `alembic upgrade head` against MySQL (WS8).

**Anti-goals (failure even if it "works")**
- Any secret or real credential committed.
- Stack traces in any response body.
- `CORS_ORIGINS="*"` accepted.
- `localhost` hardcoded in backend code (Mission: deployment-ready by configuration).
- A throwaway empty migration.

## 4. User Stories

- **US-1** GIVEN a fresh clone and the README, WHEN the developer follows the setup steps, THEN both backend and frontend start locally without editing source code.
- **US-2** GIVEN the backend is running, WHEN anyone calls `GET /health`, THEN they receive `200 {"status":"ok"}` regardless of database state.
- **US-3** GIVEN any request that fails (unknown route, wrong method, invalid body, unhandled exception, domain error), WHEN the response is returned, THEN its body is `{code, message}` (plus `details` for 422) and contains no stack trace.
- **US-4** GIVEN `CORS_ORIGINS` lists the frontend origin, WHEN the browser sends a preflight from that origin, THEN it is allowed; WHEN it comes from any other origin, THEN no CORS allow header is returned.
- **US-5** GIVEN a developer runs the test suite, WHEN the test database URL does not name `seminar_registration_test`, THEN the guard refuses before any connection is attempted.
- **US-6** GIVEN the frontend calls the API, WHEN the API returns an error body, THEN the client raises a typed `ApiError` carrying `status`, `code`, `message`, and optional `details`.

## 5. Functional Requirements

- **FR-1 Health.** `GET /health` (no `/api` prefix, no auth, no DB access) returns `200` `{"status":"ok"}`.
- **FR-2 Settings.** `Settings` (pydantic-settings) reads env vars / `backend/.env`:
  - `DATABASE_URL` — required string.
  - `CORS_ORIGINS` — required, comma-separated, ≥1 origin, each `http(s)://host[:port]` with no trailing slash and no path; `*` rejected.
  - Unknown env keys are ignored (later workstreams add fields).
- **FR-3 Error envelope.** Centralized handlers produce:

  | Trigger | Status | `code` | `message` |
  |---|---|---|---|
  | Unknown route | 404 | `not_found` | `Resource not found` |
  | Wrong method | 405 | `method_not_allowed` | `Method not allowed` |
  | Request validation failure | 422 | `validation_error` | `Request validation failed` + `details: [{field, message}]` |
  | `DomainError` with registered code | mapped status | error's `code` | error's `message` |
  | `DomainError` with unregistered code | 500 | `internal_error` | `Internal server error` |
  | Any other exception | 500 | `internal_error` | `Internal server error` |
  | Other `HTTPException` | its status | `bad_request` / `unauthorized` / `forbidden` / `http_error` | its string detail, else standard phrase |

- **FR-4 Domain error mechanism.** `app/core/errors.py` defines `DomainError(code, message)` with no HTTP knowledge. `app/api/errors.py` owns `STATUS_BY_CODE: dict[str, int]` (empty in WS1; WS3+ register codes such as `event_full → 409`).
- **FR-5 CORS.** `CORSMiddleware` with `allow_origins=settings.cors_origins`, `allow_credentials=False`, `allow_methods=["GET","POST","PATCH","OPTIONS"]`, `allow_headers=["Authorization","Content-Type"]`.
- **FR-6 API router.** An empty `APIRouter(prefix="/api")` is mounted for WS3+ to extend.
- **FR-7 Database plumbing.** `app/db/base.py` (`Base(DeclarativeBase)`, empty) and `app/db/session.py` (lazy engine, `SessionLocal`, `get_db` dependency). No connection is made at import or startup.
- **FR-8 Alembic.** `backend/alembic.ini` + `backend/migrations/env.py`; `sqlalchemy.url` blank in the ini, injected from `Settings.database_url`; `target_metadata = Base.metadata`; `versions/` empty.
- **FR-9 Test DB guard.** `assert_test_database_url(url: str) -> None` raises `UnsafeTestDatabaseError` unless the URL's database name is exactly `seminar_registration_test`. Pure function; no I/O.
- **FR-10 Env templates.** `backend/.env.example` lists all eight §8 variables plus `TEST_DATABASE_URL`, with placeholder values and the consuming workstream noted. `frontend/.env.example` lists `VITE_API_BASE_URL`.
- **FR-11 Frontend scaffold.** Vite + React + TypeScript; `build` = `tsc -b && vite build`; ESLint + Vitest; React Router with placeholder routes `/` (Home), `/e/:slug` (PublicEventPlaceholder), `*` (NotFound).
- **FR-12 API client.** `apiFetch<T>(path, init?)` prefixes `VITE_API_BASE_URL`, sends/parses JSON, and throws `ApiError` per §5 (Implementation).
- **FR-13 Repo hygiene.** Root `.gitignore` excludes `.env`, `.venv/`, `node_modules/`, `dist/`, `uploads/`, `__pycache__/`, `.pytest_cache/`. `.npmrc` sets `save-exact=true`.
- **FR-14 Docs.** `README.md` documents prerequisites, backend and frontend setup, run, test, lint, and build commands. `specs/tech-stack.md` "Environment & tooling notes" updated to the uv toolchain.

## 6. Non-Functional Requirements

- **Security:** no secrets in git (S4); responses never include stack traces (§5); server logs record method, path, and exception type only — no request bodies or headers (PII/token safety).
- **Configuration:** env-only; no `localhost` literals in backend code (Axiom 7, §8).
- **Data integrity:** schema changes only via Alembic; `create_all` reserved for the guarded test DB (D7).
- **Simplicity:** no Docker, queues, caches, or extra frameworks (Axiom 5).
- **Performance:** `/health` performs no I/O.
- **Pinning:** Python deps pinned with `==`; npm deps saved exact and locked in `package-lock.json`.

## 7. Acceptance Criteria

- [ ] `GET /health` → `200 {"status":"ok"}` with MySQL stopped.
- [ ] 404, 405, 422, 500 and `DomainError` responses match FR-3 exactly.
- [ ] 500 responses contain no traceback text.
- [ ] Allowed-origin preflight returns `access-control-allow-origin`; disallowed origin does not.
- [ ] `CORS_ORIGINS="*"` and empty `CORS_ORIGINS` fail `Settings` validation.
- [ ] Guard rejects every URL whose DB name ≠ `seminar_registration_test`.
- [ ] `alembic heads` exits 0 with no revisions.
- [ ] `.venv\Scripts\python -m pytest` passes.
- [ ] `npm.cmd run lint`, `npm.cmd run test`, `npm.cmd run build` pass.
- [ ] `git status` shows no `.env`; `.env.example` files list every variable.
- [ ] README steps reproduce a running backend and frontend on a clean machine.
