# WS8 Quality Verification — Implementation Plan (1 Day, ≤ 3h Cap)

> **For agentic workers:** Follow strict TDD (`write failing test → observe failure → implement → verify pass`) using `.venv\Scripts\python -m ...` (from `backend/`), `powershell -ExecutionPolicy Bypass -File ...` (from repo root), and `npm.cmd --prefix frontend ...` (from repo root). Never commit changes to git.

**Feature folder:** `specs/feature/2026-11-28-ws8-quality-verification/`
**Milestone:** M1 — Workstream WS8 (Quality & Verification)
**Goal:** Close Milestone 1 with an executable `-m critical` invariant gate, a guarded fresh-MySQL migration & constraint gate, a secret-hygiene scanner covering tracked and untracked non-ignored files, scripted V1–V4 lifecycle evidence in `specs/verification/ws8-evidence.md`, and complete README/`specs/context.md` documentation.
**Architecture:** Zero product-code changes; adds pytest marker metadata, two backend verification test modules, one PowerShell 5.1 secret-hygiene script, `.gitignore` `credentials/` rule, verification evidence document, and handoff docs.
**Tech Stack:** Python 3.14, pytest, SQLAlchemy 2.x, Alembic (`001`), MySQL 8 (`seminar_registration_test`), PowerShell 5.1+, Vitest / Vite / ESLint (`npm.cmd`).
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Schedule Overview

| Day | Focus Area | Tasks Included | Est. Time | Deliverable |
|---|---|---|---|---|
| Day 1 | M1 Quality Gate & Verification Evidence | T1 (`critical` marker & meta-gate), T2 (Fresh MySQL migration test), T3 (`verify-secrets.ps1` & `.gitignore`), T4 (Scripted V1–V4 lifecycle & `ws8-evidence.md`), T5 (`README.md`, `specs/context.md`, final gate) | 3h | Green M1 verification gates + `specs/verification/ws8-evidence.md` |

## 2. Global Constraints

- **Governing Rules:** Axioms 1–8; S1–S12; D1–D11; constitution §5, §6, §7, §8.
- **Command Runner:**
  - From `backend/`: `.venv\Scripts\python -m pytest ...`, `.venv\Scripts\python -m alembic ...`
  - From repo root: `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1`, `npm.cmd --prefix frontend run test|lint|build`
- **Database Safety:** Never connect migration/drop tests to any DB except `seminar_registration_test` validated by `assert_test_database_url`. Always clear `get_settings.cache_clear()` before and after overriding `DATABASE_URL`, and explicitly drop `alembic_version` during test setup/cleanup.
- **Secret Discipline (S4, S8):** Never print matched secret lines in `verify-secrets.ps1`. Redact all QR tokens in `ws8-evidence.md` to `…<last8>`.
- **Commit Policy:** Do **not** run `git commit`. Leave working tree clean of temporary files for owner review on `Milestone1Branch`.

## 3. Prerequisites

- WS1–WS7 code and tests present in workspace (`221 passed, 1 skipped` backend; `97 passed` frontend).
- `backend/.venv/Scripts/python.exe` and `frontend/node_modules` installed.
- Local MySQL 8 running with `seminar_registration_test` database reachable via `TEST_DATABASE_URL` (falls back to clean `pytest.skip` when MySQL is unreachable, though live run is preferred).

## 4. Review Focus (High-Risk Seams)

1. **`get_settings()` `@lru_cache` poisoning (`F2`):** Covered by `test_fresh_migration.py` clearing `get_settings.cache_clear()` before `command.upgrade` and in `finally`.
2. **Orphaned `alembic_version = '001'` after `Base.metadata.drop_all` (`F2`):** Covered by `_drop_all_including_alembic(engine)` dropping `alembic_version` prior to `command.upgrade(config, "head")` and in `finally`.
3. **MySQL `utf8mb4` case-insensitive collation vs `D11` (`F2`):** Covered by `test_fresh_migration.py` asserting exact-case behavior via `public_repo.get_public_event_with_count(session, "K7f2q9ab") is None`.
4. **Uncommitted working tree & untracked file scanning (`F1`):** Covered by `scripts/verify-secrets.ps1` enumerating `git ls-files --cached --others --exclude-standard` without failing on uncommitted WS7/WS8 edits unless `-RequireCleanTree` is passed.
5. **Credential directory coverage (`F1`):** Covered by `.gitignore` `credentials/` entry and `git check-ignore -q` checks on both `credentials/probe.json` and `backend/credentials/probe.json`.

---

## 5. Task Breakdown (Day 1)

### Task T1 — Critical Marker & Meta-Gate (`30 min`)
- **Files:**
  - Create: `backend/tests/test_ws8_gate.py`
  - Modify: `backend/pyproject.toml`, `backend/tests/test_registration_service.py`, `backend/tests/test_check_in_repository.py`, `backend/tests/test_events_repository.py`, `backend/tests/test_check_in_api.py`
- **Interfaces:**
  - Consumes: `[tool.pytest.ini_options]` in `backend/pyproject.toml`; AST of `backend/tests/test_*.py`.
  - Produces: `@pytest.mark.critical` on the exact six M1 invariant test functions; `pytest -m critical` gate.
- **Steps:**
  - [ ] Write `backend/tests/test_ws8_gate.py` asserting `critical` marker registration in `backend/pyproject.toml`, exact 6-node AST match across `backend/tests/`, and subprocess `.venv\Scripts\python -m pytest -m critical` passing 6 tests with zero `PytestUnknownMarkWarning`.
  - [ ] Run from `backend/`: `.venv\Scripts\python -m pytest tests/test_ws8_gate.py` → observe **FAIL** (RED).
  - [ ] Add `markers = ["critical: M1 critical invariant gate"]` to `backend/pyproject.toml` and `@pytest.mark.critical` to the six target functions.
  - [ ] Run from `backend/`: `.venv\Scripts\python -m pytest tests/test_ws8_gate.py` and `.venv\Scripts\python -m pytest -m critical` → observe **PASS** (6 critical passed, meta-gate passed).

### Task T2 — Guarded Fresh-MySQL Migration & Constraint Gate (`45 min`)
- **Files:**
  - Create: `backend/tests/test_fresh_migration.py`
- **Interfaces:**
  - Consumes: `tests.support.db_guard.assert_test_database_url`, `app.core.config.get_settings`, `alembic.command`, `alembic.config.Config`, `app.repositories.public.get_public_event_with_count`.
  - Produces: `test_fresh_migration_guard_rejects_unsafe_urls` (always runs) and `test_fresh_mysql_upgrade_head_and_constraints` (runs on MySQL `TEST_DATABASE_URL`, skips cleanly if unset).
- **Steps:**
  - [ ] Write `backend/tests/test_fresh_migration.py` implementing guard rejection test + full empty-DB `alembic upgrade head` test (`001` head, 4 tables, `qr_token` unique index, `checked_in_at` nullable, duplicate `qr_token` & `(event_id, email)` `IntegrityError`, `capacity = 0` check failure, `ON DELETE CASCADE`, `public_repo` exact-case slug check, `alembic_version` + `get_settings.cache_clear()` cleanup).
  - [ ] Run without `TEST_DATABASE_URL` from `backend/`: `.venv\Scripts\python -m pytest tests/test_fresh_migration.py -rs` → guard test passes, MySQL test skips cleanly with `"TEST_DATABASE_URL (MySQL) not set"`.
  - [ ] Run with guarded MySQL `TEST_DATABASE_URL` (`seminar_registration_test`) from `backend/`: `.venv\Scripts\python -m pytest tests/test_fresh_migration.py` → observe **PASS** (2 passed) when MySQL 8 is running.

### Task T3 — Secret-Hygiene Scanner & `.gitignore` Hardening (`35 min`)
- **Files:**
  - Modify: `.gitignore`
  - Create: `scripts/verify-secrets.ps1`
  - Modify: `backend/tests/test_ws8_gate.py` (add automated scanner negative/positive fixture tests using temporary files cleaned in `finally` or isolated temp check)
- **Interfaces:**
  - Consumes: `git ls-files --cached --others --exclude-standard`, `git check-ignore -q`.
  - Produces: `scripts/verify-secrets.ps1` (`exit 0` clean, `exit 1` with rule/file/line only on violation).
- **Steps:**
  - [ ] Write `scripts/verify-secrets.ps1` before adding `credentials/` to `.gitignore`; run `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` → observe **FAIL** (`credentials/` not ignored — RED).
  - [ ] Add `credentials/` to `.gitignore`.
  - [ ] Verify negative cases (temporary untracked secret fixture with fake `PRIVATE KEY`, `AIza...`, and 24-char `re_...` triggers `exit 1` with rule name + file:line only and zero secret text; `re_placeholder_api_key` passes; temporary fixture deleted immediately).
  - [ ] Run `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` on workspace → observe **PASS** (`exit 0`).

### Task T4 — Scripted V1–V4 Lifecycle Execution & `ws8-evidence.md` (`40 min`)
- **Files:**
  - Create: `specs/verification/ws8-evidence.md`
- **Steps:**
  - [ ] Execute scripted live lifecycle verification exercising FastAPI routes + persistence + static QR serving + ticket delivery (`sent` or `skipped` per local env) + check-in (`checked_in`, repeat `already_checked_in`, `wrong_event` `409`) + duplicate registration (`409 already_registered`, zero QR leak), cleaning up temporary test artifacts afterward.
  - [ ] Record complete output, timestamps, HTTP statuses, DB assertions, and automated gate results in `specs/verification/ws8-evidence.md` mapped to `project-requirements.txt` #1–#4, redacting all QR tokens to `…<last8>`.
  - [ ] Re-run `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` to verify `ws8-evidence.md` itself passes secret scan (`exit 0`).

### Task T5 — Documentation, Living Record & Final Gate (`30 min`)
- **Files:**
  - Modify: `README.md`, `specs/context.md`
- **Steps:**
  - [ ] Add WS8 row to `README.md` Feature Suites table and add **Final Verification (WS8 / M1 Gate)** runbook section with exact PowerShell commands.
  - [ ] Run all FR-6 final gate commands (`pytest -m critical`, `pytest`, `alembic heads`, `test_fresh_migration.py`, `verify-secrets.ps1`, `npm.cmd test`, `npm.cmd lint`, `npm.cmd build`) and verify exit `0`.
  - [ ] Update `specs/context.md` with WS8 summary, inventory, architectural decisions, final test counts, and M1 sign-off / M2 handoff, then re-run `verify-secrets.ps1` one final time.

## 6. Day 1 Definition of Done

- [ ] All 5 tasks T1–T5 completed via RED → GREEN discipline.
- [ ] `.venv\Scripts\python -m pytest -m critical` passes 6/6 with no marker warnings.
- [ ] Full backend `pytest` suite, `alembic heads` (`001`), `test_fresh_migration.py`, `verify-secrets.ps1`, frontend `test`, `lint`, and `build` all exit `0`.
- [ ] `specs/verification/ws8-evidence.md`, `README.md`, and `specs/context.md` complete and free of secrets/full tokens.
- [ ] `git status` shows no stray scratch files and zero new commits created.
