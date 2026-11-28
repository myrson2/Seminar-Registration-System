# Day 1 Execution Brief: M1 Quality Verification & Final Hardening

**Feature Folder:** `specs/feature/2026-11-28-ws8-quality-verification/`
**Assignee:** Implementation Agent
**Role:** Quality & Verification Engineer
**Time Budget:** ≤ 3 hours (Day 1 of 1)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## Lead Architect's Note

WS8 is our Milestone 1 release gate — add zero product features, zero schema changes, and zero new dependencies. Pay close attention to three traps uncovered in review: (1) always call `get_settings.cache_clear()` and drop `alembic_version` in `test_fresh_migration.py` so Alembic never touches a cached `DATABASE_URL` or short-circuits on a leftover `'001'` stamp; (2) scan `git ls-files --cached --others --exclude-standard` in `scripts/verify-secrets.ps1` so new untracked WS8 files (`ws8-evidence.md`) are scanned while uncommitted branch work passes cleanly; and (3) redact every QR token in `ws8-evidence.md` to `…<last8>`. Leave all changes uncommitted for the owner.

---

## Task T1 — Critical Marker & Meta-Gate

- **Objective:** Register `@pytest.mark.critical` and enforce exact 6-test coverage across capacity, duplicate registration, atomic check-in, and ownership masking.
- **Architectural Invariants & Constraints:** Axiom 4, Axiom 6, Axiom 8, S5, S6, S7, D5, D6, D10, §5, §7.
- **Files to Create/Modify:**
  - Create: `backend/tests/test_ws8_gate.py`
  - Modify: `backend/pyproject.toml`, `backend/tests/test_registration_service.py`, `backend/tests/test_check_in_repository.py`, `backend/tests/test_events_repository.py`, `backend/tests/test_check_in_api.py`
- **Specification & Interface Requirements:**
  - `backend/pyproject.toml` adds `markers = ["critical: M1 critical invariant gate"]`.
  - Exact 6 functions marked `@pytest.mark.critical` (see `implementation.md` §4.1).
- **Edge Cases You Must Cover:**
  - [ ] Unknown marker warning treated as error (`-W error::pytest.PytestUnknownMarkWarning`) → 0 warnings.
  - [ ] Extra accidental `@pytest.mark.critical` on any 7th test → fails `test_ws8_gate.py`.
- **Step-by-Step Execution Plan:**
  ```powershell
  # From backend/
  .venv\Scripts\python -m pytest tests/test_ws8_gate.py   # Expected: FAIL (RED)
  # Apply pyproject.toml + 6 decorators
  .venv\Scripts\python -m pytest tests/test_ws8_gate.py   # Expected: PASS (GREEN)
  .venv\Scripts\python -m pytest -m critical              # Expected: 6 passed
  ```

---

## Task T2 — Guarded Fresh-MySQL Migration Test

- **Objective:** Prove `alembic upgrade head` (`001`) succeeds from an empty MySQL 8 `seminar_registration_test` schema and enforces D1, D2, D3, D4, D7, and D11.
- **Architectural Invariants & Constraints:** Axiom 3, D1, D2, D3, D4, D7, D11; no `Session.begin()`.
- **Files to Create/Modify:**
  - Create: `backend/tests/test_fresh_migration.py`
- **Specification & Interface Requirements:**
  - Reject unsafe DB names via `assert_test_database_url` before engine creation.
  - Skip cleanly with `"TEST_DATABASE_URL (MySQL) not set"` when `TEST_DATABASE_URL` is absent.
  - Clear `get_settings.cache_clear()` before `command.upgrade` and in `finally`; drop `registrations`, `events`, `organizers`, and `alembic_version` before upgrade and in `finally`.
- **Edge Cases You Must Cover:**
  - [ ] Non-test DB URL (`seminar_registration`) → raises `UnsafeTestDatabaseError`.
  - [ ] Pre-existing `alembic_version = '001'` in `seminar_registration_test` → dropped cleanly before `command.upgrade(config, "head")`.
  - [ ] Duplicate `qr_token` and duplicate `(event_id, email)` → `IntegrityError` (`D3`).
  - [ ] `Event(capacity=0)` → fails `ck_events_capacity_positive` (`D4`).
  - [ ] `public_repo.get_public_event_with_count(session, "K7f2q9ab")` when `"k7f2q9ab"` is seeded → `None` (`D11`).
  - [ ] Deleting `Event` cascades to delete `Registration` (`D2`).
- **Step-by-Step Execution Plan:**
  ```powershell
  # From backend/ (without TEST_DATABASE_URL)
  Remove-Item Env:TEST_DATABASE_URL -ErrorAction SilentlyContinue
  .venv\Scripts\python -m pytest tests/test_fresh_migration.py -rs   # Expected: 1 passed, 1 skipped

  # From backend/ (with local MySQL 8 test DB when available)
  $env:TEST_DATABASE_URL = "mysql+pymysql://app_user:change_me@127.0.0.1:3306/seminar_registration_test?charset=utf8mb4"
  .venv\Scripts\python -m pytest tests/test_fresh_migration.py       # Expected: 2 passed
  ```

---

## Task T3 — Secret-Hygiene Scanner & `.gitignore` Hardening

- **Objective:** Ensure `credentials/` and `backend/credentials/` are gitignored and scan all tracked + untracked non-ignored files for leaked keys without printing secret contents.
- **Architectural Invariants & Constraints:** Axiom 7, S4, §8.
- **Files to Create/Modify:**
  - Modify: `.gitignore`
  - Create: `scripts/verify-secrets.ps1`
  - Modify: `backend/tests/test_ws8_gate.py` (automated scanner behavior tests)
- **Edge Cases You Must Cover:**
  - [ ] `credentials/probe.json` and `backend/credentials/probe.json` both confirmed ignored via `git check-ignore -q`.
  - [ ] Uncommitted WS7/WS8 files do **not** cause false failure by default; new untracked files **are** scanned.
  - [ ] `re_placeholder_api_key` in `backend/.env.example` and `README.md` → `exit 0`.
  - [ ] Injected fake RSA private key header, `AIza...` (39 chars), or `re_...` (23+ chars) → `exit 1` printing rule name + `<file>:<line>` only, never secret content.
- **Step-by-Step Execution Plan:**
  ```powershell
  # From repo root (before .gitignore edit)
  powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1   # Expected: FAIL (CREDENTIALS_NOT_IGNORED)
  # Add credentials/ to .gitignore
  powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1   # Expected: PASS (exit 0)
  ```

---

## Task T4 — Scripted V1–V4 Lifecycle & `specs/verification/ws8-evidence.md`

- **Objective:** Execute the complete organizer → public registration → QR PNG → ticket email/fallback → check-in lifecycle and record redacted proof in `specs/verification/ws8-evidence.md`.
- **Architectural Invariants & Constraints:** Axiom 1, Axiom 4, S4, S6, S7, S8, S11, D6, D9, D10; tokens redacted to `…<last8>`.
- **Files to Create/Modify:**
  - Create: `specs/verification/ws8-evidence.md`
- **Edge Cases You Must Cover:**
  - [ ] `V1` (`project-requirements.txt` #1): Organizer creates event (`201`), attendee registers (`201`), DB stores normalized fields, duplicate email returns `409 already_registered` with zero `qr_token` in body.
  - [ ] `V2` (`project-requirements.txt` #2): Canonical UUID4 `qr_token` persisted; PNG file valid and `GET /static/qrcodes/{qr_token}.png` returns `200 image/png`.
  - [ ] `V3` (`project-requirements.txt` #3): Ticket delivery transitions `email_status` to `sent` (live Resend) or `skipped` (S11 console fallback); registration remains committed.
  - [ ] `V4` (`project-requirements.txt` #4): First check-in returns `200 checked_in`; repeat returns `200 already_checked_in` with identical `checked_in_at`; cross-event check-in returns `409 wrong_event`; zero `qr_token` in check-in response; token recorded as `…<last8>` only.

---

## Task T5 — Documentation, Living Record & Final Gate

- **Objective:** Update `README.md` and `specs/context.md`, run the complete FR-6 gate, and verify clean uncommitted branch state.
- **Files to Create/Modify:**
  - Modify: `README.md`, `specs/context.md`
- **Step-by-Step Execution Plan:**
  ```powershell
  # From backend/
  .venv\Scripts\python -m pytest -m critical
  .venv\Scripts\python -m pytest
  .venv\Scripts\python -m alembic heads

  # From repo root
  powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1
  npm.cmd --prefix frontend run test
  npm.cmd --prefix frontend run lint
  npm.cmd --prefix frontend run build
  ```

---

## Day 1 Definition of Done

- [ ] `backend/pyproject.toml`, 6 `@pytest.mark.critical` tests, `test_ws8_gate.py`, and `test_fresh_migration.py` green.
- [ ] `.gitignore` includes `credentials/` and `scripts/verify-secrets.ps1` exits `0` across all tracked + untracked files.
- [ ] `specs/verification/ws8-evidence.md` complete with V1–V4 mapped to `project-requirements.txt` #1–#4 and tokens redacted to `…<last8>`.
- [ ] `README.md` and `specs/context.md` updated accurately.
- [ ] All final commands exit `0`; zero temporary files left behind; zero git commits created.
