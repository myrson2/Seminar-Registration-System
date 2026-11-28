# WS8 Quality Verification — Specification

**Feature folder:** `specs/feature/2026-11-28-ws8-quality-verification/`
**Milestone:** M1 — Workstream WS8 (Quality & Verification)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)
**Status:** Approved — ready for implementation
**Estimated effort:** 1 day × 3h
**Dependency:** WS1–WS7 complete

## 1. Context & Motivation

[specs/roadmap.md](../../roadmap.md) defines WS8 as *"pytest critical invariants; four manual verifications; fresh-DB migration; secret scan; setup docs."* WS1–WS7 have been implemented and validated: foundation, data layer, auth, organizer events, public registration, QR/email, and organizer check-in. [specs/context.md](../../context.md) records 221 backend tests passing (plus 1 skipped), 97 frontend tests passing, clean lint, and clean production build after WS7.

The remaining M1 obligation is proving that the full organizer → attendee → QR/email → check-in lifecycle works end-to-end against real persistence and that the repository meets every [constitution §7](../../constitution.md) quality gate. [project-requirements.txt](../../../project-requirements.txt) and [specs/roadmap.md](../../roadmap.md) require four verifications:
1. **Registration stored (`V1`):** Organizer creates an event; public form submission stores attendee details accurately in MySQL, and duplicate registration is rejected (`409 already_registered`).
2. **Unique QR generated (`V2`):** Each registration produces a unique canonical UUID4 `qr_token` and valid PNG image served at `/static/qrcodes/{qr_token}.png`.
3. **Confirmation email (`V3`):** Ticket email with event details + inline CID QR delivers (`email_status = sent` when live Resend + allowed recipient/domain) or cleanly records the console fallback (`email_status = skipped` per S11/D9).
4. **On-site check-in (`V4`):** Submitting the QR UUID4 marks the attendee `checked_in` once and returns `already_checked_in` (preserving the original timestamp) on repeat scan; camera capture remains deferred to M2.

WS8 closes M1 with an executable `@pytest.mark.critical` gate, a guarded fresh-MySQL migration & constraint gate, a secret-hygiene scanner covering tracked and untracked non-ignored files, a scripted live lifecycle verification recorded in `specs/verification/ws8-evidence.md`, and final documentation updates.

## 2. Approaches Considered & Decision

| Approach | Summary | Verdict |
|---|---|---|
| **A. Evidence-gated final verification suite + scripted live lifecycle** | Mark six existing invariant tests `critical`, add guarded fresh-MySQL migration test, add PowerShell secret scanner over non-ignored working-tree files, execute scripted V1–V4 lifecycle against FastAPI + MySQL, and record redacted evidence in `specs/verification/ws8-evidence.md`. | **SELECTED** — satisfies constitution §7, roadmap WS8, and `project-requirements.txt` #1–#4 without adding product surface or dependencies. |
| B. Browser E2E automation suite (Playwright/Cypress) | Add Playwright and automate Google OAuth popups + inbox scraping. | Rejected — new dependency, brittle external OAuth/inbox automation, outside M1 scope. |
| C. Prose/screenshot-only manual checklist | Run ad-hoc clicks by hand without repeatable gates. | Rejected — cannot enforce critical invariants, fresh-DB DDL constraints, or secret hygiene automatically. |
| D. Re-run existing unit tests only | Rely solely on existing 221 backend + 97 frontend tests. | Rejected — does not prove empty-DB `alembic upgrade head`, MySQL collation/constraint behavior, secret hygiene, or full V1–V4 lifecycle evidence. |
| E. Camera QR decoding in M1 | Build browser WebRTC camera scanner for V4. | Rejected — constitution §6 and roadmap explicitly defer camera scanning to M2; manual/scanner UUID4 token entry exercises the identical server contract. |

**Command runner decision (SELECTED):** Use `.venv\Scripts\python -m ...` (from `backend/`), `.venv\Scripts\python -m alembic ...` (from `backend/`), `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` (from repo root), and `npm.cmd` (`--prefix frontend` from repo root or directly inside `frontend/`). Do not use `uv run` or bare `npm` per [specs/tech-stack.md](../../tech-stack.md).

**Lifecycle execution decision (SELECTED):** Execute a scripted live lifecycle check against the FastAPI application + guarded MySQL database (exercising organizer event creation, anonymous public registration, duplicate `409` rejection, QR PNG generation + `/static/qrcodes/{qr_token}.png` serving, ticket delivery via live Resend or S11 console fallback, and first/repeat/wrong-event check-in) to populate `specs/verification/ws8-evidence.md` with deterministic timestamps, statuses, and redacted `…<last8>` token suffixes.

**Email decision (SELECTED):** When `RESEND_API_KEY` is live and recipient is deliverable (e.g., Resend account owner inbox on trial domain or verified sender domain), record `email_status = sent`; when `RESEND_API_KEY` is missing, blank, or placeholder (`re_placeholder*`), accept `email_status = skipped` with console fallback note per S11 and D9.

## 3. Goals, Non-goals, Anti-goals

**Goals:**
- Implement FR-1…FR-6: `critical` pytest marker + meta-gate test, guarded fresh-MySQL migration & constraint test, secret-hygiene scanner + `.gitignore` hardening, scripted V1–V4 evidence record, README + `specs/context.md` updates, and final verification gate.
- Prove the four M1 invariant classes in constitution §7 (capacity enforcement, duplicate registration, atomic check-in, ownership masking) via `-m critical`.
- Prove an empty MySQL 8 `seminar_registration_test` database upgrades cleanly to head `001` with all tables, foreign keys (`ON DELETE CASCADE`), unique constraints, `CHECK (capacity > 0)`, and exact-case repository slug behavior.
- Record V1–V4 lifecycle evidence mapped 1-to-1 to `project-requirements.txt` #1–#4 and `specs/roadmap.md` M1 exit criteria, with all tokens redacted to `…<last8>`.

**Non-goals:**
- New product endpoints, UI routes, schema changes, new Alembic revisions, or new Python/npm packages.
- Playwright/Cypress, camera QR scanning (M2), rate limiting (M2), timezone conversion (M2), Docker, or CI/CD.
- Creating git commits (WS8 leaves working tree uncommitted on `Milestone1Branch` for owner review).

**Anti-goals:**
- Allowing `alembic upgrade head` or `drop_all` in tests to touch any database other than `seminar_registration_test` (including via cached `get_settings()`).
- Printing matched secret values, full QR UUIDs, Firebase tokens, or raw PII in scanner output or `specs/verification/ws8-evidence.md`.
- Failing the secret scanner merely because WS7/WS8 changes are uncommitted, or skipping untracked new files before commit.

## 4. User Stories

- **US-1** GIVEN an empty `seminar_registration_test` MySQL 8 database, WHEN `alembic upgrade head` runs, THEN head is `001` and all M1 tables, foreign keys (`ON DELETE CASCADE`), unique indexes, `CHECK (capacity > 0)`, and exact-case slug repository lookups hold.
- **US-2** GIVEN the repository on an uncommitted or committed branch, WHEN `scripts/verify-secrets.ps1` runs, THEN `credentials/` and `backend/credentials/` are confirmed gitignored and every tracked or untracked non-ignored file is verified free of private keys, Google API keys, and live Resend keys without printing secret contents.
- **US-3** GIVEN an organizer creates an open event (`V1`), WHEN an attendee registers on `/api/public/events/{slug}/registrations`, THEN MySQL stores the normalized registration row accurately and a second submission with the same email returns `409 already_registered` with zero QR disclosure (`S6`).
- **US-4** GIVEN a committed registration (`V2`, `V3`), WHEN ticket delivery runs, THEN a valid PNG exists at `uploads/qrcodes/{qr_token}.png` (served `200 image/png` at `/static/qrcodes/{qr_token}.png`) and `email_status` transitions to `sent` (live Resend) or `skipped` (S11 console fallback) without rolling back the registration (`D9`).
- **US-5** GIVEN the attendee's canonical lowercase UUID4 token (`V4`), WHEN the owning organizer submits check-in, THEN the first request returns `200 checked_in` and the repeat request returns `200 already_checked_in` with the identical second-precision `checked_in_at` timestamp (`S7`, `D6`, `D10`).
- **US-6** GIVEN all automated and lifecycle gates pass, WHEN M1 is reviewed for sign-off, THEN `specs/verification/ws8-evidence.md` and `specs/context.md` provide complete, secret-free verification evidence.

## 5. Functional Requirements

- **FR-1 Critical marker & meta-gate.** Add `markers = ["critical: M1 critical invariant gate"]` to `[tool.pytest.ini_options]` in `backend/pyproject.toml`. Decorate exactly these six existing test functions with `@pytest.mark.critical`:
  - `tests/test_registration_service.py::test_register_attendee_serial_final_capacity_contention` (D5 capacity enforcement)
  - `tests/test_registration_service.py::test_register_attendee_check_order_duplicate_before_closed_and_full` (S6/D3 duplicate registration & zero QR leak)
  - `tests/test_check_in_repository.py::test_claim_check_in_first_time` (S7/D6 atomic check-in transition)
  - `tests/test_check_in_repository.py::test_claim_check_in_repeat_preserves_first_timestamp` (S7/D6/D10 repeat idempotency)
  - `tests/test_events_repository.py::test_get_owned_event_masks_cross_owner` (S5 repository ownership masking)
  - `tests/test_check_in_api.py::test_check_in_api_non_owned_event_masks_404` (S5/§5 API 404 ownership masking)
  Add `backend/tests/test_ws8_gate.py` asserting that `backend/pyproject.toml` declares `critical`, that AST inspection of `backend/tests/` finds `@pytest.mark.critical` on those exact six functions and nowhere else, and that `.venv\Scripts\python -m pytest -m critical` (from `backend/`) collects and passes 6 tests with no `PytestUnknownMarkWarning`.

- **FR-2 Guarded fresh-MySQL migration test.** Add `backend/tests/test_fresh_migration.py`:
  1. Assert `assert_test_database_url` raises `UnsafeTestDatabaseError` on non-test URLs (`seminar_registration`, `production`, blank) before any engine is constructed.
  2. Read `TEST_DATABASE_URL` from `os.environ`; if unset or not starting with `mysql`, call `pytest.skip("TEST_DATABASE_URL (MySQL) not set")`. Validate with `assert_test_database_url(url)`.
  3. Use `monkeypatch.setenv("DATABASE_URL", url)` and `monkeypatch.setenv("CORS_ORIGINS", "http://127.0.0.1:5173")`, and call `get_settings.cache_clear()` before running Alembic **and** in `finally` so `migrations/env.py` cannot read a cached non-test `Settings` instance.
  4. Drop `registrations`, `events`, `organizers`, and `alembic_version` (`DROP TABLE IF EXISTS` in FK-safe order) before `command.upgrade(config, "head")` and again in `finally` cleanup so prior `alembic_version = '001'` state never turns `upgrade head` into a no-op.
  5. After `command.upgrade(config, "head")`, assert:
     - `ScriptDirectory.from_config(config).get_heads() == ["001"]` and `SELECT version_num FROM alembic_version` == `"001"` (`D7`);
     - reflected tables include `organizers`, `events`, `registrations`, `alembic_version` (`D1`);
     - `registrations.qr_token` has unique index `ix_registrations_qr_token` and `registrations.checked_in_at` is nullable (`D3`, `D6`);
     - inserting `Organizer` → `Event(slug="k7f2q9ab", capacity=10)` → `Registration` succeeds;
     - duplicate `qr_token` raises `IntegrityError` (`D3`) and duplicate `(event_id, email)` raises `IntegrityError` (`D3`);
     - `Event` with `capacity = 0` raises `IntegrityError` or `OperationalError` from `ck_events_capacity_positive` (`D4`);
     - `public_repo.get_public_event_with_count(session, "k7f2q9ab")` returns the seeded event while `public_repo.get_public_event_with_count(session, "K7f2q9ab")` returns `None` (`D11` exact-case enforcement on MySQL `utf8mb4`);
     - deleting the `Event` cascades to delete its `Registration` (`D2`).
  6. Never call `Session.begin()`.

- **FR-3 Secret-hygiene scanner & `.gitignore` hardening.** Add `credentials/` to `.gitignore` (covering both `credentials/` and `backend/credentials/`). Add PowerShell 5.1-compatible `scripts/verify-secrets.ps1` accepting optional `param([switch]$RequireCleanTree)`:
  1. When `-RequireCleanTree` is specified, fail (`exit 1`) if `git status --porcelain` is non-empty; by default, allow uncommitted working-tree changes so pre-commit branch verification succeeds without violating the no-commit policy.
  2. Enumerate `git ls-files --cached --others --exclude-standard` (must be non-empty) and filter to existing files on disk so **both tracked files and new untracked non-ignored files** (e.g., `specs/verification/ws8-evidence.md`, `scripts/verify-secrets.ps1`) are scanned while gitignored paths (`.env`, `.venv/`, `node_modules/`, `credentials/`, `backend/credentials/`, `uploads/`) are excluded.
  3. Assert `git check-ignore -q credentials/probe.json` and `git check-ignore -q backend/credentials/probe.json` both exit `0`.
  4. Scan candidate text files line-by-line against three forbidden regexes:
     - `PRIVATE_KEY`: `-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----`
     - `GOOGLE_API_KEY`: `AIza[0-9A-Za-z_-]{35}`
     - `RESEND_API_KEY`: `re_[A-Za-z0-9]{20,}` (`re_placeholder_api_key` must pass cleanly)
  5. On any violation, print only `[FAIL] <RULE_NAME> in <relative-path>:<line>` — **never** print the matched line or secret value (`S4`) — and `exit 1`. Exit `0` when all checks pass.

- **FR-4 Consolidated verification evidence (`specs/verification/ws8-evidence.md`).** Execute the automated gates and scripted V1–V4 lifecycle run and record results in `specs/verification/ws8-evidence.md` containing:
  - Environment metadata (OS, Python, Node/npm, MySQL 8 test DB, Alembic head `001`, timestamp);
  - Automated Gate table with exact commands, working directories, exit codes, and test counts;
  - V1–V4 lifecycle evidence mapped explicitly to `project-requirements.txt` #1–#4 and `specs/roadmap.md` M1 exit criteria (`V1` Organizer Event Create + Public Registration Stored + Duplicate `409` Blocked; `V2` Unique UUID4 `qr_token` + QR PNG File & `/static/qrcodes/...` `200 image/png`; `V3` Ticket Email Delivery `sent` or S11 Console Fallback `skipped`; `V4` Check-in First `checked_in`, Repeat `already_checked_in` with identical timestamp, Wrong-Event `409`, Zero QR in Response);
  - Redaction discipline: QR tokens redacted to `…<last8>` only; organizer/attendee emails masked or synthetic example domains (`@example.com`); zero secrets, Firebase tokens, or full UUIDs (`S4`).

- **FR-5 Documentation & living record updates.**
  - Update `README.md`: add `[WS8 Quality Verification](specs/feature/2026-11-28-ws8-quality-verification/)` to the Feature Suites table and add a **Final Verification (WS8 / M1 Gate)** section with exact copy-paste PowerShell commands and working directories.
  - Update `specs/context.md` **after** all gates pass: record WS8 implementation inventory, decisions, final test counts, and M1 completion / M2 handoff.

- **FR-6 Final verification gate.** Run and verify exit code `0` for:
  - From `backend/`:
    - `.venv\Scripts\python -m pytest -m critical`
    - `.venv\Scripts\python -m pytest`
    - `.venv\Scripts\python -m alembic heads`
    - `.venv\Scripts\python -m pytest tests/test_fresh_migration.py` (with guarded `$env:TEST_DATABASE_URL` when MySQL 8 is reachable)
  - From repo root:
    - `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1`
    - `npm.cmd --prefix frontend run test`
    - `npm.cmd --prefix frontend run lint`
    - `npm.cmd --prefix frontend run build`
  - Confirm `git log -1` is unchanged (no git commits created).

## 6. Non-Functional Requirements

- **Security (`S1`–`S12`):** Zero secrets, tokens, or full QR UUIDs in `specs/verification/ws8-evidence.md`, scanner stdout, or git-tracked/untracked non-ignored files (`S4`, `S8`). Cross-owner `404` masking (`S5`) and duplicate `409` non-disclosure (`S6`) verified in `-m critical`.
- **Data Integrity (`D1`–`D11`):** Guarded test DB enforcement (`assert_test_database_url`), `get_settings.cache_clear()` isolation, `alembic_version` clean reset/teardown, head `001` unchanged (`D7`), naive second-precision `DATETIME` preserved (`D10`), and exact-case repository slug lookup verified on MySQL `utf8mb4` (`D11`).
- **Reproducibility:** Every command in `README.md`, `task.md`, and `ws8-evidence.md` specifies its exact working directory and valid Windows PowerShell syntax.
- **Performance:** `-m critical` completes in < 2 seconds; full backend + frontend + secret scan + build gate completes well within a single session.

## 7. Acceptance Criteria Checklist

- [ ] `backend/pyproject.toml` registers `critical: M1 critical invariant gate` with zero `PytestUnknownMarkWarning`.
- [ ] `backend/tests/test_ws8_gate.py` passes and `.venv\Scripts\python -m pytest -m critical` (from `backend/`) runs and passes the exact six critical tests.
- [ ] `backend/tests/test_fresh_migration.py` rejects non-test URLs, skips cleanly when `TEST_DATABASE_URL` is unset, clears `get_settings()` cache, resets `alembic_version`, and passes all D1/D2/D3/D4/D7/D11 assertions on MySQL 8 `seminar_registration_test`.
- [ ] `.gitignore` ignores `credentials/` (both root and `backend/credentials/`).
- [ ] `scripts/verify-secrets.ps1` scans both tracked and untracked non-ignored files, exits `0` on the uncommitted repo (including `re_placeholder_api_key`), exits `1` on injected private-key / Google-key / 20+-char `re_` fixtures without printing secret content, and supports optional `-RequireCleanTree`.
- [ ] `specs/verification/ws8-evidence.md` records environment, all gate exit codes, and V1–V4 lifecycle results mapped to `project-requirements.txt` #1–#4 with tokens redacted to `…<last8>`.
- [ ] `README.md` and `specs/context.md` are updated accurately after gates pass.
- [ ] All FR-6 commands exit `0` and no git commit is created.

## 8. Governance Compliance Matrix

| Rule ID | Verbatim Constitution Obligation | WS8 Enforcement & Verification |
|---|---|---|
| **Axiom 1** | MySQL is the single source of truth. Email is delivery, never state. | `test_fresh_migration.py` + V1/V3 verify DB registration persists regardless of `sent`/`skipped` email delivery. |
| **Axiom 2** | Verify server-side. Identity and ownership are checked on every protected action. | Critical tests `test_get_owned_event_masks_cross_owner` & `test_check_in_api_non_owned_event_masks_404`. |
| **Axiom 3** | Relational integrity is enforced by the schema — foreign keys, unique constraints, checks — not only by application code. | `test_fresh_migration.py` proves MySQL FKs (`CASCADE`), uniques, and `CHECK (capacity > 0)` after `alembic upgrade head`. |
| **Axiom 4** | Critical actions are idempotent. Duplicate registrations are blocked; check-in is recorded exactly once. | Critical duplicate-registration and check-in first/repeat tests + V1/V4 lifecycle evidence. |
| **Axiom 5** | Demo-scale simplicity. No queues, caches, microservices, Docker, or premature abstraction in M1. | Zero new dependencies, containers, or services introduced in WS8. |
| **Axiom 6** | Least privilege. Attendees are anonymous; organizers see and modify only their own events. | V1 anonymous public registration + critical cross-owner 404 masking tests. |
| **Axiom 7** | Deployability by configuration. No environment-specific hardcoding; secrets live in env vars. | Guarded `TEST_DATABASE_URL` env config + `scripts/verify-secrets.ps1` + `.env.example` completeness. |
| **Axiom 8** | Tests are part of done. Critical invariants require automated coverage. | `test_ws8_gate.py`, `test_fresh_migration.py`, `pytest -m critical` (6/6), full backend & Vitest suites. |
| **S1** | Firebase Auth is the only authentication mechanism. Only organizers sign in (Google); attendees never authenticate. | Full auth suite + anonymous V1 public registration verification. |
| **S2** | Every protected endpoint uses one shared dependency, `get_current_organizer` (`firebase-admin`, `email_verified`, upsert). | Full backend auth & API suites + protected event/check-in endpoints in V1/V4. |
| **S3** | Organizer identity comes only from verified token claims — never from request body, query string, or headers. | Critical cross-owner API & repository tests + schema `extra="forbid"` suite. |
| **S4** | No Firebase ID/refresh tokens, service-account JSON, Resend API keys, or DB passwords in MySQL, git, or logs. | `scripts/verify-secrets.ps1` + `credentials/` gitignore + `…<last8>` redaction in `ws8-evidence.md`. |
| **S5** | Every organizer resource is ownership-checked. Non-owned resources return 404 to mask existence (IDOR prevention). | Critical tests `test_get_owned_event_masks_cross_owner` & `test_check_in_api_non_owned_event_masks_404`. |
| **S6** | A duplicate registration returns `409 already_registered` and never reveals the existing QR. | Critical test `test_register_attendee_check_order_duplicate_before_closed_and_full` + V1 duplicate check. |
| **S7** | Check-in is atomic and recorded once. Second scan returns `already_checked_in`; another event's QR returns `wrong_event`. | Critical claim tests + V4 first/repeat/wrong-event check-in verification. |
| **S8** | QR payload is a UUID4 only — no PII. The QR URL is treated as a bearer capability, acceptable for M1. | V2 QR PNG verification + token redaction (`…<last8>`) in `ws8-evidence.md`. |
| **S9** | CORS origins are configured from env and restricted to the deployed frontend origin. | `tests/test_cors.py` & `tests/test_settings.py` in full backend suite. |
| **S10** | `ORGANIZER_ALLOWLIST` restricts who may become an organizer; the demo runs with it set. | `tests/test_auth_unit.py` & `tests/test_auth_api.py` in full backend suite. |
| **S11** | Resend requires a verified sender domain before real attendee delivery; without key, console fallback marks `skipped`. | V3 records `email_status = sent` (allowlisted trial/verified recipient) or `skipped` (console fallback). |
| **S12** | Public input is validated and normalized: emails trimmed and lowercased; contact number stored as a string. | V1 normalization check + `tests/test_validation.py` in full backend suite. |
| **D1** | MySQL 8.0, InnoDB, `utf8mb4`. | `test_fresh_migration.py` against MySQL 8 `seminar_registration_test`. |
| **D2** | Foreign keys: `events.organizer_id -> organizers.id`; `registrations.event_id -> events.id ON DELETE CASCADE`. | `test_fresh_migration.py` cascade delete assertion + `tests/test_models.py`. |
| **D3** | Unique constraints: `organizers.firebase_uid`, `organizers.email`, `events.slug`, `registrations.qr_token`, `(event_id, email)`. | `test_fresh_migration.py` duplicate `qr_token` & `(event_id, email)` assertions. |
| **D4** | `CHECK (capacity > 0)` on events. | `test_fresh_migration.py` `capacity = 0` rejection on MySQL 8 + `tests/test_models.py`. |
| **D5** | Registration acceptance (open + capacity) evaluated inside a transaction with an event row lock. | Critical test `test_register_attendee_serial_final_capacity_contention` + MySQL concurrent slot test. |
| **D6** | Check-in uses `UPDATE ... WHERE checked_in_at IS NULL` to guarantee single transition. | Critical tests `test_claim_check_in_first_time` & `test_claim_check_in_repeat_preserves_first_timestamp`. |
| **D7** | Alembic is the only schema-change mechanism. `create_all` is forbidden in deployed environments. | `alembic heads` == `001` + `test_fresh_migration.py` runs `command.upgrade(config, "head")`. |
| **D8** | Capacity edits below the current registration count are rejected with `409`. | `tests/test_events_service.py` & `tests/test_events_api.py` in full backend suite. |
| **D9** | `email_status` is one of `pending \| sent \| failed \| skipped`. Failed email never rolls back registration. | V3 lifecycle verification + `tests/test_ticket_delivery.py` in full backend suite. |
| **D10** | Times stored as local naive `DATETIME` in M1 under single-timezone assumption. | Critical repeat check-in timestamp preservation test + V4 naive ISO timestamp check. |
| **D11** | Event slugs are server-generated 8-character base62 values, retried on collision. | `test_fresh_migration.py` exact-case `public_repo` slug lookup on MySQL + `tests/test_slug.py`. |
| **§5** | API & error semantics (`200`, `201`, `401`, `404` masked, `409`, `422`, `{code, message}`, no stack traces). | Critical 404 masking API test + V1/V4 status checks + `tests/test_errors.py`. |
| **§6** | Milestone 1 scope discipline (no camera scan, Docker, queues, rate limiting, CI/CD). | Enforced by WS8 Non-goals & `test_ws8_gate.py`. |
| **§7** | Quality gate & definition of done (pytest critical invariants, 4 verifications, fresh-DB upgrade, no secrets, README). | Entire WS8 deliverable (`-m critical`, `test_fresh_migration.py`, `verify-secrets.ps1`, `ws8-evidence.md`, `README.md`). |
| **§8** | Deployment & configuration invariants (env-only config, `.env` gitignored, `.env.example` complete). | `scripts/verify-secrets.ps1` + `.gitignore` + `tests/test_settings.py`. |
