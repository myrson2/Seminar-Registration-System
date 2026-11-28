# WS8 Quality Verification — Implementation Blueprint

**Feature folder:** `specs/feature/2026-11-28-ws8-quality-verification/`
**Milestone:** M1 — Workstream WS8 (Quality & Verification)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Stack & Tooling

- **Backend runner (from `backend/`):** `.venv\Scripts\python -m pytest`, `.venv\Scripts\python -m alembic`
- **Secret scanner (from repo root):** `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1`
- **Frontend runner (from repo root):** `npm.cmd --prefix frontend run test|lint|build`
- **Database:** MySQL 8.0 (`seminar_registration_test`, guarded by `assert_test_database_url`); zero schema changes (Alembic head remains `001`).

## 2. Architecture & File Structure

```text
repo root/
├─ backend/
│  ├─ pyproject.toml                              # MODIFY: register `critical` pytest marker
│  ├─ alembic.ini                                 # READ ONLY (sqlalchemy.url blank -> Settings)
│  ├─ migrations/
│  │  ├─ env.py                                   # READ ONLY (reads get_settings().database_url)
│  │  └─ versions/001_initial_schema.py           # READ ONLY (head = "001")
│  └─ tests/
│     ├─ test_ws8_gate.py                         # ADD: marker/AST/scanner meta-gate
│     ├─ test_fresh_migration.py                  # ADD: guarded MySQL fresh-DB & constraint gate
│     ├─ test_registration_service.py             # MODIFY: add 2 @pytest.mark.critical decorators
│     ├─ test_check_in_repository.py              # MODIFY: add 2 @pytest.mark.critical decorators
│     ├─ test_events_repository.py                # MODIFY: add 1 @pytest.mark.critical decorator
│     └─ test_check_in_api.py                     # MODIFY: add 1 @pytest.mark.critical decorator
├─ scripts/
│  └─ verify-secrets.ps1                          # ADD: PowerShell 5.1 secret-hygiene scanner
├─ specs/
│  ├─ feature/2026-11-28-ws8-quality-verification/
│  │  ├─ specification.md
│  │  ├─ plan.md
│  │  ├─ implementation.md
│  │  ├─ task.md
│  │  └─ validation.md
│  ├─ verification/
│  │  └─ ws8-evidence.md                          # ADD: consolidated automated + V1–V4 evidence
│  └─ context.md                                  # MODIFY: post-implementation M1 completion record
├─ README.md                                       # MODIFY: WS8 suite row + final verification runbook
└─ .gitignore                                      # MODIFY: add `credentials/` ignore rule
```

## 3. Data Schema

No new tables, columns, indexes, or Alembic revisions are introduced in WS8. Head remains `001` (`organizers`, `events`, `registrations`, `alembic_version`).

## 4. Core Logic & Exact Contracts

### 4.1 Critical Pytest Marker (`FR-1`)

`backend/pyproject.toml`:
```toml
[tool.pytest.ini_options]
testpaths = ["tests"]
pythonpath = ["."]
addopts = "-p no:cacheprovider"
markers = [
    "critical: M1 critical invariant gate",
]
```

Exact 6 decorated test functions (`EXPECTED_CRITICAL_NODES`):
```python
EXPECTED_CRITICAL_NODES = {
    "tests/test_registration_service.py::test_register_attendee_serial_final_capacity_contention",
    "tests/test_registration_service.py::test_register_attendee_check_order_duplicate_before_closed_and_full",
    "tests/test_check_in_repository.py::test_claim_check_in_first_time",
    "tests/test_check_in_repository.py::test_claim_check_in_repeat_preserves_first_timestamp",
    "tests/test_events_repository.py::test_get_owned_event_masks_cross_owner",
    "tests/test_check_in_api.py::test_check_in_api_non_owned_event_masks_404",
}
```

`backend/tests/test_ws8_gate.py` verifies:
1. `tomllib` parse of `backend/pyproject.toml` contains `"critical: M1 critical invariant gate"` in `tool.pytest.ini_options.markers`.
2. `ast` walk across all `backend/tests/test_*.py` files discovers `@pytest.mark.critical` on `EXPECTED_CRITICAL_NODES` and **zero** extra functions.
3. Subprocess `[sys.executable, "-m", "pytest", "-m", "critical", "-W", "error::pytest.PytestUnknownMarkWarning"]` with `cwd=backend_dir` exits `0` and reports `6 passed`.

### 4.2 Guarded Fresh-MySQL Migration Gate (`FR-2`)

`backend/tests/test_fresh_migration.py` core mechanics:
```python
def _drop_all_including_alembic(engine: Engine) -> None:
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE IF EXISTS registrations"))
        conn.execute(text("DROP TABLE IF EXISTS events"))
        conn.execute(text("DROP TABLE IF EXISTS organizers"))
        conn.execute(text("DROP TABLE IF EXISTS alembic_version"))
```

Isolation sequence inside `test_fresh_mysql_upgrade_head_and_constraints(monkeypatch)`:
1. Read `url = os.environ.get("TEST_DATABASE_URL", "").strip()`. If `not url` or `not url.startswith("mysql")`: `pytest.skip("TEST_DATABASE_URL (MySQL) not set")`.
2. `assert_test_database_url(url)` — guarantees database name is strictly `seminar_registration_test`.
3. `monkeypatch.setenv("DATABASE_URL", url)` and `monkeypatch.setenv("CORS_ORIGINS", "http://127.0.0.1:5173")`; call `get_settings.cache_clear()`.
4. Construct `engine = create_engine(url)` and `config = Config(str(backend_dir / "alembic.ini"))` (`config.attributes["configure_logger"] = False`).
5. Inside `try ... finally`:
   - `_drop_all_including_alembic(engine)`
   - `command.upgrade(config, "head")`
   - Assert `ScriptDirectory.from_config(config).get_heads() == ["001"]` and `alembic_version.version_num == "001"`.
   - Reflect schema via `inspect(engine)` → assert tables `{"organizers", "events", "registrations", "alembic_version"}`, unique `ix_registrations_qr_token`, and nullable `registrations.checked_in_at`.
   - Exercise `Session(engine)` (autobegin + `commit()`/`rollback()`, never `Session.begin()`):
     - Insert valid `Organizer`, `Event(slug="k7f2q9ab", capacity=10)`, `Registration` → succeeds.
     - Insert duplicate `qr_token` → `IntegrityError` (`D3`), `session.rollback()`.
     - Insert duplicate `(event_id, email)` → `IntegrityError` (`D3`), `session.rollback()`.
     - Insert `Event(..., capacity=0)` → `IntegrityError | OperationalError` (`D4`), `session.rollback()`.
     - Assert `public_repo.get_public_event_with_count(session, "k7f2q9ab") is not None` and `public_repo.get_public_event_with_count(session, "K7f2q9ab") is None` (`D11`).
     - Delete `Event` and `commit()` → assert `Registration` count is `0` (`D2` `ON DELETE CASCADE`).
   - `finally`: close session, `_drop_all_including_alembic(engine)`, `engine.dispose()`, `get_settings.cache_clear()`.

### 4.3 Secret-Hygiene Scanner (`FR-3`)

`scripts/verify-secrets.ps1`:
```powershell
param(
    [switch]$RequireCleanTree
)
$ErrorActionPreference = "Stop"
```
1. Resolve repo root via `git rev-parse --show-toplevel` and `Push-Location` into it (`Pop-Location` in `finally`).
2. If `$RequireCleanTree`: run `git status --porcelain`; if non-empty, write `[FAIL] DIRTY_WORKING_TREE` and `exit 1`.
3. Verify `credentials/` ignore rules:
   - Run `git check-ignore -q credentials/probe.json` (`$LASTEXITCODE -eq 0`) and `git check-ignore -q backend/credentials/probe.json` (`$LASTEXITCODE -eq 0`); otherwise write `[FAIL] CREDENTIALS_NOT_IGNORED` and `exit 1`.
4. Gather files via `git ls-files --cached --others --exclude-standard` (if empty, `[FAIL] NO_FILES_FOUND`, `exit 1`). Filter to existing leaf files (`Test-Path -LiteralPath $relPath -PathType Leaf`).
5. For each file, skip binary files (containing byte `0`), then scan lines with `[System.Text.RegularExpressions.Regex]::IsMatch` (case-sensitive!) against:
   - `PRIVATE_KEY`: `-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----`
   - `GOOGLE_API_KEY`: `AIza[0-9A-Za-z_-]{35}`
   - `RESEND_API_KEY`: `re_[A-Za-z0-9]{20,}`
6. Record violations as `[FAIL] <RULE> in <path>:<lineNumber>` (never printing line content). If any violation exists, `exit 1`; else print `[OK] Secret scan passed (<N> files checked)` and `exit 0`.

## 5. API Contracts Exercised in Scripted Lifecycle (`FR-4`)

No new API endpoints are added. The scripted V1–V4 lifecycle exercises existing contracts end-to-end:
- `POST /api/events` → `201 EventOut` (`V1` setup)
- `GET /api/public/events/{slug}` → `200 PublicEventOut` (`V1` discovery, exact-case slug)
- `POST /api/public/events/{slug}/registrations` → `201 RegistrationReceipt` (`V1` stored, `V2` PNG generated, `V3` background ticket delivery)
- `POST /api/public/events/{slug}/registrations` (duplicate email) → `409 {"code": "already_registered", ...}` with zero `qr_token` (`V1` / `S6`)
- `GET /static/qrcodes/{qr_token}.png` → `200` `Content-Type: image/png` with PNG magic header `\x89PNG\r\n\x1a\n` (`V2`)
- `GET /api/events/{id}/registrations` → `200 list[AttendeeOut]` verifying `email_status` (`sent` or `skipped`) (`V3`)
- `POST /api/events/{id}/check-in` → `200 {"result": "checked_in", ...}` on first scan, `200 {"result": "already_checked_in", ...}` with identical `checked_in_at` on repeat scan, and `409 {"code": "wrong_event", ...}` on a second event (`V4`)

## 6. Control Flow Sequence

```mermaid
sequenceDiagram
    participant Gate as WS8 Final Gate
    participant Pytest as Pytest (-m critical & full)
    participant MySQL as MySQL 8 (seminar_registration_test)
    participant App as FastAPI + Services + Static QR
    participant Scan as scripts/verify-secrets.ps1
    participant Doc as specs/verification/ws8-evidence.md

    Gate->>Pytest: pytest -m critical (from backend/)
    Pytest-->>Gate: 6 passed (capacity, duplicate, check-in, ownership)
    Gate->>MySQL: test_fresh_migration.py (drop -> alembic upgrade head 001 -> D1..D11 -> drop)
    MySQL-->>Gate: 001 verified, constraints enforced, clean teardown
    Gate->>App: Scripted V1-V4 lifecycle (create event -> register -> dup 409 -> QR PNG -> email/fallback -> check-in 1st & 2nd)
    App-->>Doc: Record statuses, timestamps, redacted ...<last8> token
    Gate->>Scan: verify-secrets.ps1 (git check-ignore + tracked & untracked scan)
    Scan-->>Gate: [OK] 0 secrets leaked (ws8-evidence.md included)
```

## 7. Failure Handling Matrix

| Scenario | Gate / Component | Expected Outcome |
|---|---|---|
| Missing or extra `@pytest.mark.critical` decorator | `test_ws8_gate.py` | Fails AST node set equality assertion |
| Unregistered marker warning | `test_ws8_gate.py` | Fails `-W error::pytest.PytestUnknownMarkWarning` |
| `TEST_DATABASE_URL` unset | `test_fresh_migration.py` | Skips MySQL migration test cleanly; guard unit test still runs and passes |
| `TEST_DATABASE_URL` points to `seminar_registration` (non-test DB) | `assert_test_database_url` | Raises `UnsafeTestDatabaseError` before engine creation |
| `credentials/` missing from `.gitignore` | `scripts/verify-secrets.ps1` | Exits `1` with `[FAIL] CREDENTIALS_NOT_IGNORED` |
| Tracked or untracked file contains private key / `AIza...` / 20+ char `re_...` | `scripts/verify-secrets.ps1` | Exits `1` with `[FAIL] <RULE> in <file>:<line>` (zero secret content printed) |
| `backend/.env.example` contains `re_placeholder_api_key` | `scripts/verify-secrets.ps1` | Passes (`placeholder` < 20 alphanumeric chars) |
| Placeholder/absent `RESEND_API_KEY` during V3 | `ticket_delivery` + `ws8-evidence.md` | Records `email_status = skipped` with console fallback note (valid per S11/D9) |

## 8. Migrations & Test Data Strategy

- **Migrations:** Read-only verification of existing revision `001_initial_schema.py`; no new revisions created.
- **Test Data Isolation:** `test_fresh_migration.py` drops all tables + `alembic_version` in `finally` and clears `get_settings()` cache. Any temporary files or QR images created during scripted V1–V4 verification use isolated `tmp_path` / test DB state and are deleted before the final gate runs.
