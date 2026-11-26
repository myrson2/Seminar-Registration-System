# WS1 Foundation — Validation

**Feature folder:** `specs/feature/2026-11-26-ws1-foundation/`
**Milestone:** M1 — Workstream WS1 (Foundation)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 0. Seams Under Test

| Seam | Catches | Misses |
|---|---|---|
| HTTP via `TestClient(create_app(settings))` | health contract, error envelope, CORS headers | real Uvicorn/network behavior |
| `Settings(...)` construction | env parsing, CORS validation, required vars | `.env` file discovery on disk |
| `assert_test_database_url(url)` | unsafe DB names reaching tests | actual MySQL connectivity (WS2) |
| Alembic `ScriptDirectory` | broken config, accidental revisions | `upgrade head` against MySQL (WS8) |
| `apiFetch()` with stubbed `fetch` | error-body → `ApiError` mapping | real browser CORS (manual QA) |

## 1. Automated Test Matrix

| Test file | Coverage target | Key cases & invariants |
|---|---|---|
| `backend/tests/test_settings.py` | FR-2, US-4 | comma split + trim; reject `*`, empty, trailing slash/path; missing `DATABASE_URL` |
| `backend/tests/test_health.py` | FR-1, US-2 | 200 `{"status":"ok"}` with unreachable DB |
| `backend/tests/test_errors.py` | FR-3, FR-4, US-3 | 404, 405, 422+details, registered/unregistered `DomainError`, 500 without traceback + log record |
| `backend/tests/test_cors.py` | FR-5, US-4 | allowed origin echoed; unknown origin has no header |
| `backend/tests/test_db_guard.py` | FR-9, US-5 | accepts exact name; rejects base name, suffix, prefix, missing, empty, malformed |
| `backend/tests/test_alembic_config.py` | FR-8 | zero heads; blank `sqlalchemy.url` |
| `frontend/src/api/client.test.ts` | FR-12, US-6 | 200 body; 409 envelope; 422 details; non-JSON → `unknown_error`; network → `network_error` |
| `npm.cmd run lint` / `build` | FR-11 | ESLint clean; `tsc -b` type-check; Vite bundle |

## 2. Reference Fixtures

```python
SETTINGS = Settings(_env_file=None,
    database_url="mysql+pymysql://u:p@unreachable.invalid:3306/seminar_registration",
    cors_origins="http://a.test")
SAFE_URL   = "mysql+pymysql://u:p@localhost:3306/seminar_registration_test?charset=utf8mb4"
UNSAFE_URLS = ["mysql+pymysql://u:p@localhost/seminar_registration",
               "mysql+pymysql://u:p@localhost/seminar_registration_test_old",
               "mysql+pymysql://u:p@localhost/prod_seminar_registration_test",
               "mysql+pymysql://u:p@localhost/", "", "not a url"]
```

## 3. Governance Compliance Matrix

| Rule ID | Invariant | Enforcement | Verification |
|---|---|---|---|
| Axiom 5 | Demo-scale simplicity | No Docker/queues/caches; single FastAPI app + Vite | Code review; dependency list in `requirements.txt` |
| Axiom 7 | Deployability by configuration | `Settings` env-only; no `localhost` in `app/` | `test_settings.py`; `Select-String localhost` → none |
| Axiom 8 | Tests are part of done | Every FR traced to a test | §1 matrix all green |
| S4 | No secrets in git/logs | `.gitignore`; placeholder `.env.example`; logs omit bodies/headers | `git check-ignore`; `test_errors.py` log assertion |
| S9 | CORS from env, restricted | `CORSMiddleware(allow_origins=settings.cors_origins)`; `*` rejected | `test_cors.py`; `test_settings.py::test_cors_rejects_wildcard` |
| D1 | MySQL 8, InnoDB, utf8mb4 | `?charset=utf8mb4` in `DATABASE_URL` template | `.env.example` review (tables in WS2) |
| D7 | Alembic only; `create_all` forbidden in deployed envs | Alembic configured with zero revisions; guard restricts `create_all` to test DB | `test_alembic_config.py`; `test_db_guard.py` |
| §5 | Error semantics, no stack traces | Centralized handlers, `{code, message}` | `test_errors.py` |
| §7 | Quality gate: `.env.example` complete, README end-to-end | T6, T10 | Manual QA steps 1–2, 6 |
| §8 | Env-only config; `.env` ignored | `Settings`; `.gitignore` | `git status` after setup |
| Scope (§6) | No out-of-scope work | No auth, tables, Docker, CI | Review against plan file list |

Not applicable to this feature: Axioms 1–4, 6; S1–S3, S5–S8, S10–S12; D2–D6, D8–D11.

## 4. Manual QA & Exploratory Runbook

1. Fresh clone → follow README backend steps → `uvicorn` starts; `http://localhost:8000/health` → `{"status":"ok"}`.
2. Follow README frontend steps → `npm.cmd run dev` → `/`, `/e/abc12345`, `/random` render Home, Public placeholder, NotFound.
3. Open `/docs` → only `/health` listed.
4. `curl.exe -i -X POST http://localhost:8000/health` → 405 envelope.
5. From the Vite dev page console: `fetch("http://localhost:8000/health")` succeeds; change `CORS_ORIGINS` to another origin, restart, retry → browser CORS error.
6. Set `CORS_ORIGINS=*`, start `uvicorn` → startup fails naming `cors_origins`.
7. `git status` → no `.env`, `.venv`, `node_modules`, `dist`.
