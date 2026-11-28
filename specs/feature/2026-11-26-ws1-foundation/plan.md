# WS1 Foundation — Implementation Plan (2 days × 3h, hard cap 4h/day)

> **For agentic workers:** execute one task at a time, in order. Each step is a red → green vertical slice: one failing test, minimal code to pass, next test. Do not commit; the owner commits on a feature branch.

**Goal:** a runnable, tested backend + frontend skeleton with the shared error/CORS/config contracts that WS2–WS8 inherit.
**Architecture:** FastAPI app factory → centralized exception handlers + CORS → empty `/api` router; Alembic with zero revisions; Vite/React scaffold with a typed fetch client.
**Tech Stack:** Python 3.14 · FastAPI 0.165.0 · Uvicorn 0.54.0 · Pydantic 2.14.4 · pydantic-settings 2.16.3 · SQLAlchemy 2.1.9 · Alembic 1.20.1 · PyMySQL 1.2.4 · pytest 9.2.0 · httpx · React 19.3.1 · TypeScript 7.0.2 · Vite 8.3.8 · React Router 7.18.6 · ESLint · Vitest.
**Spec:** [specs/feature/2026-11-26-ws1-foundation/](./specification.md)

## Schedule

| Day | Focus Area | Tasks Included | Est. Time | Deliverable |
|---|---|---|---|---|
| 1 | Backend core | T1 hygiene & toolchain · T2 settings · T3 health · T4 error envelope · T5 CORS · T6 env template | 3h | Bootable API with error/CORS contracts, tests green |
| 2 | Tooling & frontend | T7 test-DB guard · T8 DB plumbing + Alembic · T9 frontend scaffold + API client · T10 README | 3h | Alembic configured, frontend builds/lints/tests, README complete |

## Global Constraints

- Constitution: Axiom 5, Axiom 7, Axiom 8, S4, S9, D7, §5, §7, §8.
- Backend commands run from `backend/` via `.venv\Scripts\python -m …`; frontend via `npm.cmd` from `frontend/`.
- Layer boundaries ([tech-stack](../../tech-stack.md)): routers hold no business logic; `app/core` has no FastAPI imports.
- Backend code contains no `localhost` literal; tests build `Settings(_env_file=None, …)` explicitly.
- No commits by tasks.

## Prerequisites (owner)

1. `uv` installed (verified: 0.12.3). Node 24 + npm 11 (verified).
2. Network access for `uv pip install` and `npm.cmd install`.
3. MySQL 8.0 is **not** required for WS1. Add `C:\Program Files\MySQL\MySQL Server 8.0\bin` to PATH before WS2.

## Review Focus

1. Traceback leakage on 500 → `test_errors.py::test_unhandled_exception_hides_traceback`.
2. Wildcard/empty CORS accepted → `test_settings.py::test_cors_rejects_wildcard`, `::test_cors_rejects_empty`.
3. Disallowed origin gets allow header → `test_cors.py::test_preflight_from_unknown_origin_not_allowed`.
4. Guard prefix/suffix bypass (`seminar_registration_test_old`, `seminar_registration`) → `test_db_guard.py`.
5. Accidental Alembic revision → `test_alembic_config.py::test_no_revisions_yet`.
6. Non-JSON error body crashes client → `client.test.ts` "non-JSON error".

---

## Day 1

### T1 — Repo hygiene & toolchain

**Files:** Create `.gitignore`, `backend/requirements.txt`, `backend/requirements-dev.txt`, `backend/pyproject.toml`. Modify `specs/tech-stack.md` (Environment & tooling notes).
**Interfaces:** Produces the `.venv` and pinned dependency set.

- [ ] Write `.gitignore` (FR-13).
- [ ] `requirements.txt`: `fastapi==0.165.0`, `uvicorn==0.54.0`, `pydantic==2.14.4`, `pydantic-settings==2.16.3`, `sqlalchemy==2.1.9`, `alembic==1.20.1`, `pymysql==1.2.4`.
- [ ] `requirements-dev.txt`: `-r requirements.txt`, `pytest==9.2.0`, `httpx==<resolved exact>`.
- [ ] `pyproject.toml`: `[tool.pytest.ini_options]` only (`testpaths=["tests"]`, `pythonpath=["."]`).
- [ ] `uv venv --python 3.14 .venv` then `uv pip install -r requirements-dev.txt --python .venv`.
- [ ] Verify: `.venv\Scripts\python -m pytest` → exit code 5 (no tests collected) — environment works.
- [ ] Amend `specs/tech-stack.md` lines 64–65 to the uv toolchain.

### T2 — Settings

**Files:** Create `app/__init__.py`, `app/core/__init__.py`, `app/core/config.py`. Test `tests/test_settings.py`.
**Interfaces:** Produces `class Settings(BaseSettings)` with `database_url: str`, `cors_origins: list[str]`; `get_settings() -> Settings` (cached).

- [ ] Write failing test: `Settings(_env_file=None, database_url="mysql+pymysql://u:p@db/x", cors_origins="http://a.test,https://b.test")` → `cors_origins == ["http://a.test", "https://b.test"]`.
- [ ] Observe failure (ImportError).
- [ ] Implement with `NoDecode` + `field_validator` splitting on commas and stripping whitespace.
- [ ] Next tests one at a time: rejects `*`; rejects empty; rejects trailing slash/path; missing `DATABASE_URL` raises.
- [ ] Verify PASS.

### T3 — App factory & health

**Files:** Create `app/main.py`, `app/api/__init__.py`, `app/api/health.py`. Test `tests/test_health.py`, `tests/conftest.py`.
**Interfaces:** Consumes `Settings`. Produces `create_app(settings: Settings | None = None) -> FastAPI`; module-level `app = create_app()`; fixtures `settings`, `client`.

- [ ] Failing test: `client.get("/health")` → 200, `{"status":"ok"}`.
- [ ] Observe failure; implement factory + health router + empty `/api` router.
- [ ] Verify PASS. Confirm `app.main` imports with no DB connection attempted.

### T4 — Error envelope

**Files:** Create `app/core/errors.py`, `app/api/errors.py`. Modify `app/main.py`. Test `tests/test_errors.py`.
**Interfaces:** Produces `DomainError(code: str, message: str)`; `STATUS_BY_CODE: dict[str, int]`; `register_exception_handlers(app: FastAPI) -> None`.

One slice per row of FR-3, in this order:
- [ ] 404 unknown route → `not_found`.
- [ ] 405 wrong method on `/health` → `method_not_allowed`.
- [ ] 422 on a test-only route with a Pydantic body → `validation_error` + `details[0].field == "body.name"`.
- [ ] `DomainError("demo_conflict", …)` with `STATUS_BY_CODE` monkeypatched to 409 → 409 envelope.
- [ ] Unregistered `DomainError` → 500 `internal_error`.
- [ ] Unhandled `RuntimeError("secret detail")` → 500 `internal_error`; body has no `Traceback` and no `secret detail`; log record contains path and exception type. Use `TestClient(app, raise_server_exceptions=False)`.
- [ ] Verify PASS.

### T5 — CORS

**Files:** Modify `app/main.py`. Test `tests/test_cors.py`.
**Interfaces:** Consumes `Settings.cors_origins`.

- [ ] Failing test: `OPTIONS /health` with `Origin: http://a.test` and `Access-Control-Request-Method: GET` → `access-control-allow-origin == "http://a.test"`.
- [ ] Implement `CORSMiddleware` (FR-5).
- [ ] Test: origin `http://evil.test` → header absent.
- [ ] Verify PASS.

### T6 — Backend env template

**Files:** Create `backend/.env.example`.

- [ ] List all §8 vars + `TEST_DATABASE_URL`, placeholders only, consuming WS noted.
- [ ] `Copy-Item .env.example .env`, then `.venv\Scripts\python -m uvicorn app.main:app` and open `/health` → 200.

**Day 1 Definition of Done:** `.venv\Scripts\python -m pytest` green; `uvicorn` boots with `.env`; `git status` shows no `.env`/`.venv`.

---

## Day 2

### T7 — Test-database guard

**Files:** Create `tests/support/__init__.py`, `tests/support/db_guard.py`. Test `tests/test_db_guard.py`.
**Interfaces:** Produces `TEST_DATABASE_NAME = "seminar_registration_test"`, `class UnsafeTestDatabaseError(RuntimeError)`, `assert_test_database_url(url: str) -> None`. Consumed by WS2 DB fixtures.

- [ ] Failing test: accepts `mysql+pymysql://u:p@localhost:3306/seminar_registration_test?charset=utf8mb4`.
- [ ] Implement via `sqlalchemy.engine.make_url(url).database`.
- [ ] Parametrized rejections, one added per cycle: `seminar_registration`, `seminar_registration_test_old`, `prod_seminar_registration_test`, no database, empty string, malformed URL.
- [ ] Verify PASS; confirm no network I/O (runs with MySQL absent).

### T8 — DB plumbing & Alembic

**Files:** Create `app/db/__init__.py`, `app/db/base.py`, `app/db/session.py`, `alembic.ini`, `migrations/env.py`, `migrations/script.py.mako`, `migrations/versions/.gitkeep`. Test `tests/test_alembic_config.py`.
**Interfaces:** Produces `Base`, `get_engine() -> Engine`, `SessionLocal`, `get_db() -> Iterator[Session]`. Consumed by WS2.

- [ ] Failing test: `ScriptDirectory.from_config(Config("alembic.ini")).get_heads() == []`.
- [ ] `.venv\Scripts\python -m alembic init migrations`; blank `sqlalchemy.url`; edit `env.py` to use `get_settings().database_url` and `Base.metadata`.
- [ ] Test: `alembic.ini` `sqlalchemy.url` is empty (no credential in file).
- [ ] Implement `base.py` / `session.py` (lazy engine, `pool_pre_ping=True`).
- [ ] Verify: `.venv\Scripts\python -m alembic heads` exits 0 with empty output; pytest PASS.

### T9 — Frontend scaffold & API client

**Files:** Create `frontend/` via Vite React-TS template, `.npmrc`, `frontend/.env.example`, `src/api/client.ts`, `src/api/client.test.ts`, `src/routes/Home.tsx`, `src/routes/PublicEventPlaceholder.tsx`, `src/routes/NotFound.tsx`, `src/App.tsx`, `src/main.tsx`.
**Interfaces:** Produces `apiFetch<T>(path: string, init?: RequestInit): Promise<T>`, `class ApiError extends Error { status; code; details? }`, `type ApiErrorBody`.

- [ ] `npm.cmd create vite@latest frontend -- --template react-ts`; pin versions from tech-stack; `npm.cmd install -D vitest` and `react-router`, exact.
- [ ] Ensure `"build": "tsc -b && vite build"`, `"lint": "eslint ."`, `"test": "vitest run"`.
- [ ] Failing test: 409 `{code:"event_full",message:"Full"}` → `ApiError` status 409, code `event_full`.
- [ ] Implement `apiFetch`; then one case per cycle: 200 JSON returns body; 422 preserves `details`; non-JSON 502 → `unknown_error`; `fetch` rejects → status 0, `network_error`.
- [ ] Router with three placeholder routes; remove template demo assets.
- [ ] Verify `npm.cmd run lint`, `npm.cmd run test`, `npm.cmd run build` PASS.

### T10 — README

**Files:** Create `README.md`.

- [ ] Sections: overview, prerequisites, backend setup/run/test, frontend setup/run/test/lint/build, env vars table, links to `specs/`.
- [ ] Follow it in a fresh terminal; fix any step that fails.

**Day 2 Definition of Done:** pytest, Vitest, lint, and build green; `alembic heads` empty; README reproduces setup; clean `git status` apart from intended files.
