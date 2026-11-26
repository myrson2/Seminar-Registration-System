# WS1 Foundation — Implementation

**Feature folder:** `specs/feature/2026-11-26-ws1-foundation/`
**Milestone:** M1 — Workstream WS1 (Foundation)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Stack & Tooling

```powershell
# backend/
uv venv --python 3.14 .venv
uv pip install -r requirements-dev.txt --python .venv
Copy-Item .env.example .env
.venv\Scripts\python -m pytest
.venv\Scripts\python -m uvicorn app.main:app --reload
.venv\Scripts\python -m alembic heads

# frontend/
npm.cmd install
Copy-Item .env.example .env
npm.cmd run dev | test | lint | build
```

`specs/tech-stack.md` §Environment amendment:

```markdown
- Python: create the venv with `uv venv --python 3.14 .venv` and install with
  `uv pip install -r requirements-dev.txt --python .venv`. Run tools via
  `.venv\Scripts\python -m <tool>`. `uv sync` is not used (deps live in pinned requirements files).
```

## 2. Architecture & File Structure

```text
.gitignore
.npmrc                      # save-exact=true
README.md
backend/
├── .env.example
├── alembic.ini             # sqlalchemy.url left blank
├── pyproject.toml          # [tool.pytest.ini_options] only
├── requirements.txt        # runtime, == pins
├── requirements-dev.txt    # -r requirements.txt + pytest, httpx
├── app/
│   ├── main.py             # create_app(), module-level app
│   ├── core/
│   │   ├── config.py       # Settings, get_settings()
│   │   └── errors.py       # DomainError (no FastAPI imports)
│   ├── api/
│   │   ├── errors.py       # STATUS_BY_CODE, register_exception_handlers()
│   │   └── health.py       # GET /health
│   └── db/
│       ├── base.py         # Base(DeclarativeBase)
│       └── session.py      # get_engine(), SessionLocal, get_db()
├── migrations/
│   ├── env.py              # URL from Settings, target_metadata = Base.metadata
│   ├── script.py.mako
│   └── versions/.gitkeep   # empty until WS2
└── tests/
    ├── conftest.py         # settings, client fixtures
    ├── support/db_guard.py # assert_test_database_url()
    ├── test_settings.py
    ├── test_health.py
    ├── test_errors.py
    ├── test_cors.py
    ├── test_db_guard.py
    └── test_alembic_config.py
frontend/
├── .env.example            # VITE_API_BASE_URL=http://localhost:8000
├── package.json            # build: tsc -b && vite build
├── eslint.config.js
├── vite.config.ts          # vitest config (environment: node)
└── src/
    ├── main.tsx
    ├── App.tsx             # router
    ├── api/client.ts
    ├── api/client.test.ts
    └── routes/{Home,PublicEventPlaceholder,NotFound}.tsx
```

## 3. Data Schema

No tables in WS1. `Base.metadata` is empty; the first revision ships in WS2.

`DATABASE_URL` format (D1): `mysql+pymysql://<user>:<password>@<host>:3306/seminar_registration?charset=utf8mb4`.

## 4. Core Logic

```python
# app/core/config.py
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str
    cors_origins: Annotated[list[str], NoDecode]

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, v: str | list[str]) -> list[str]:
        items = [o.strip() for o in (v.split(",") if isinstance(v, str) else v) if o.strip()]
        if not items:
            raise ValueError("CORS_ORIGINS must list at least one origin")
        for o in items:
            if o == "*" or not ORIGIN_RE.fullmatch(o):  # ^https?://[^/\s]+$
                raise ValueError(f"invalid origin: {o!r}")
        return items

@lru_cache
def get_settings() -> Settings: return Settings()
```

```python
# app/core/errors.py
class DomainError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message); self.code = code; self.message = message
```

```python
# app/api/errors.py
STATUS_BY_CODE: dict[str, int] = {}          # WS3+ register codes here
HTTP_CODE = {400: "bad_request", 401: "unauthorized", 403: "forbidden",
             404: "not_found", 405: "method_not_allowed"}

def envelope(status: int, code: str, message: str, details: list | None = None) -> JSONResponse: ...
def register_exception_handlers(app: FastAPI) -> None:
    # StarletteHTTPException → HTTP_CODE.get(status, "http_error")
    # RequestValidationError → 422 validation_error, details=[{"field": ".".join(map(str, e["loc"])), "message": e["msg"]}]
    # DomainError → STATUS_BY_CODE[code] or (log warning + 500 internal_error)
    # Exception → logger.exception("unhandled %s %s", method, path) + 500 internal_error
```

```python
# tests/support/db_guard.py
TEST_DATABASE_NAME = "seminar_registration_test"
def assert_test_database_url(url: str) -> None:
    try: name = make_url(url).database
    except Exception as exc: raise UnsafeTestDatabaseError("unparseable test DB URL") from exc
    if name != TEST_DATABASE_NAME:
        raise UnsafeTestDatabaseError(f"refusing to use database {name!r}")
```

```ts
// frontend/src/api/client.ts
export type ApiErrorBody = { code: string; message: string; details?: { field: string; message: string }[] };
export class ApiError extends Error { constructor(public status: number, public code: string, message: string, public details?: ApiErrorBody["details"]) { super(message); } }
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T>;
// fetch rejects        → ApiError(0, "network_error", "Network request failed")
// !ok + valid envelope → ApiError(status, body.code, body.message, body.details)
// !ok + other body     → ApiError(status, "unknown_error", `Request failed with status ${status}`)
// ok                   → parsed JSON as T (204 → undefined)
```

## 5. API Contracts

```jsonc
// GET /health → 200
{ "status": "ok" }

// GET /nope → 404
{ "code": "not_found", "message": "Resource not found" }

// POST /health → 405
{ "code": "method_not_allowed", "message": "Method not allowed" }

// 422 (any validated endpoint)
{ "code": "validation_error", "message": "Request validation failed",
  "details": [{ "field": "body.email", "message": "Field required" }] }

// 500
{ "code": "internal_error", "message": "Internal server error" }
```

CORS preflight: `OPTIONS` with `Origin` in `CORS_ORIGINS` → `access-control-allow-origin: <origin>`; otherwise header absent.

## 6. Control Flow Sequence

```mermaid
sequenceDiagram
    participant C as Client
    participant M as CORSMiddleware
    participant R as Router
    participant H as Exception handlers
    C->>M: request (Origin header)
    M->>R: forward if route matches
    alt GET /health
        R-->>C: 200 {"status":"ok"}
    else validation / DomainError / unhandled
        R->>H: raise
        H-->>C: {code, message[, details]} (logged server-side, no traceback)
    else no route / wrong method
        R->>H: HTTPException 404/405
        H-->>C: not_found / method_not_allowed
    end
```

## 7. Failure Handling

| Scenario | Status | Code / message |
|---|---|---|
| Unknown path | 404 | `not_found` / Resource not found |
| Wrong method | 405 | `method_not_allowed` / Method not allowed |
| Invalid request body/query | 422 | `validation_error` / Request validation failed + details |
| Registered `DomainError` | mapped | error code / error message |
| Unregistered `DomainError` | 500 | `internal_error` (warning logged with code) |
| Unhandled exception | 500 | `internal_error` (exception logged with method, path) |
| Missing `DATABASE_URL` / bad `CORS_ORIGINS` | process fails at startup | pydantic `ValidationError` naming the variable |
| Test URL not `seminar_registration_test` | test session aborts | `UnsafeTestDatabaseError` |
| Frontend network failure | — | `ApiError(0, "network_error")` |

## 8. Migrations & Test Data Strategy

- Alembic configured, zero revisions. WS2 creates the first via `alembic revision --autogenerate`.
- `create_all` is permitted only on `seminar_registration_test`, after `assert_test_database_url` passes (WS2 fixture). Never in `app/` code (D7).
- `TEST_DATABASE_URL` is test-only, read by WS2 fixtures; documented in `.env.example`.
- `alembic upgrade head` on an empty database is verified in WS8.
- WS1 tests need no MySQL.
