# WS8 Quality Verification — Validation

**Feature folder:** `specs/feature/2026-11-28-ws8-quality-verification/`
**Milestone:** M1 — Workstream WS8 (Quality & Verification)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Automated Test Matrix

| Test file / command | Working Dir | Coverage target | Key cases & invariants |
|---|---|---|---|
| `.venv\Scripts\python -m pytest tests/test_ws8_gate.py` | `backend/` | FR-1, FR-3 | `critical` marker registered; exact 6 AST nodes marked (no extras); no `PytestUnknownMarkWarning`; secret scanner positive/negative rules verified |
| `.venv\Scripts\python -m pytest -m critical` | `backend/` | FR-1, §7 | 6 critical tests pass: capacity contention (`D5`), duplicate registration order & zero QR leak (`S6`), check-in first & repeat claim (`S7`/`D6`/`D10`), repo & API cross-owner 404 masking (`S5`) |
| `.venv\Scripts\python -m pytest tests/test_fresh_migration.py` | `backend/` | FR-2, D1–D4, D7, D11 | Rejects non-test URLs (`assert_test_database_url`); skips cleanly if `TEST_DATABASE_URL` unset; clears `get_settings()` cache; drops `alembic_version`; upgrades empty MySQL 8 DB to `001`; verifies FKs (`ON DELETE CASCADE`), uniques, `CHECK (capacity > 0)`, and exact-case `public_repo` slug lookup |
| `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` | repo root | FR-3, S4, §8 | Confirms `credentials/` & `backend/credentials/` ignored; scans tracked + untracked non-ignored files; passes `re_placeholder_api_key`; fails private keys / `AIza...` / 20+ char `re_...` without printing secret content |
| `.venv\Scripts\python -m pytest` | `backend/` | FR-6 | Full backend regression suite green |
| `.venv\Scripts\python -m alembic heads` | `backend/` | FR-2, FR-6, D7 | Single head `001` |
| `npm.cmd --prefix frontend run test` | repo root | FR-6 | Full frontend Vitest suite (15 files, 97 tests) green |
| `npm.cmd --prefix frontend run lint` | repo root | FR-6 | ESLint clean (`0` errors, `0` warnings) |
| `npm.cmd --prefix frontend run build` | repo root | FR-6 | `tsc -b && vite build` clean (`0` errors) |

## 2. Reference Fixtures & Lifecycle Evidence Envelope

- **Redaction format:** Canonical UUID4 token `3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b` MUST appear in `specs/verification/ws8-evidence.md` exclusively as `…2e3f4a5b` (last 8 hex characters).
- **Traceability Matrix (`V1`–`V4` ↔ `project-requirements.txt` & `specs/roadmap.md`):**

| WS8 ID | `project-requirements.txt` / `roadmap.md` Exit Criterion | Required Evidence Fields | Pass Condition |
|---|---|---|---|
| **V1** | **#1 Registration Form → DB** (+ Organizer Event Setup & Duplicate Guard) | Event ID & slug, Registration ID, normalized email (`@example.com`), duplicate attempt status & code | Event `201`; registration `201` stored accurately in DB; duplicate email returns `409 already_registered` with zero `qr_token` (`S6`, `S12`) |
| **V2** | **#2 Database & QR Code Script** | Redacted token `…<last8>`, PNG byte size / header check, `GET /static/qrcodes/...` status & content-type | Unique canonical UUID4 persisted; valid PNG generated on disk and served `200 image/png` (`S8`) |
| **V3** | **#3 Automated Email Delivery** | `email_status` (`sent` or `skipped`), delivery mode (live Resend vs S11 console fallback), registration persisted check | `email_status = sent` (allowlisted/verified recipient) or `skipped` (placeholder/absent key per `S11`/`D9`); registration never rolled back |
| **V4** | **#4 On-Site Check-in Scanner** (Manual/Scanner UUID Entry in M1) | Redacted token `…<last8>`, 1st result + `checked_in_at`, 2nd result + `checked_in_at`, wrong-event status, `qr_token` in response check (`no`) | 1st scan `200 checked_in`; 2nd scan `200 already_checked_in` with byte-identical naive second-precision timestamp (`S7`, `D6`, `D10`); wrong event `409 wrong_event`; zero `qr_token` in body/UI (`S4`) |

Reference snippet in `specs/verification/ws8-evidence.md`:
```markdown
## V4 — Check-in Verification (project-requirements.txt #4)
- Token (redacted): `…2e3f4a5b`
- First scan (`POST /api/events/{id}/check-in`): `200` — `result = "checked_in"`, `checked_in_at = "2026-11-28T21:20:00"`
- Repeat scan (`POST /api/events/{id}/check-in`): `200` — `result = "already_checked_in"`, `checked_in_at = "2026-11-28T21:20:00"` (unchanged)
- Cross-event scan: `409` — `code = "wrong_event"`
- `qr_token` present in response body or rendered UI: `no`
```

## 3. Mandatory Governance Compliance Matrix

| Rule ID | Invariant (from `specs/constitution.md`) | Enforcement Mechanism | Verification |
|---|---|---|---|
| **Axiom 1** | MySQL is the single source of truth; email is delivery, never state | Registration commits prior to delivery; failed/skipped email keeps row | `test_fresh_migration.py` + `V1`/`V3` in `ws8-evidence.md` |
| **Axiom 2** | Verify server-side; identity & ownership checked on every protected action | `get_current_organizer` + `get_owned_event` | `pytest -m critical` (`test_get_owned_event_masks_cross_owner`, `test_check_in_api_non_owned_event_masks_404`) |
| **Axiom 3** | Relational integrity enforced by schema (FKs, uniques, checks) | Revision `001_initial_schema.py` DDL | `test_fresh_migration.py` against MySQL 8 |
| **Axiom 4** | Critical actions idempotent (duplicate reg blocked; check-in recorded once) | `(event_id, email)` unique + conditional `UPDATE ... WHERE checked_in_at IS NULL` | `pytest -m critical` + `V1`/`V4` |
| **Axiom 5** | Demo-scale simplicity (no queues, caches, Docker, microservices) | Zero new dependencies or infrastructure in WS8 | `git status` + `backend/requirements*.txt` + `frontend/package.json` unchanged |
| **Axiom 6** | Least privilege (anonymous attendees; owner-scoped organizers) | Public vs protected routers + `PublicShell` / `AppShell` split | `pytest -m critical` + full backend/Vitest suites + `V1`/`V4` |
| **Axiom 7** | Deployability by configuration; secrets in env vars | `Settings` env loading + `.gitignore` | `scripts/verify-secrets.ps1` + `tests/test_settings.py` |
| **Axiom 8** | Tests are part of done; critical invariants require automated coverage | Pytest `critical` gate + meta-gate + Vitest suite | `test_ws8_gate.py` + FR-6 final gate |
| **S1–S3** | Firebase-only organizer auth, shared `get_current_organizer`, claims-only identity | `app/core/auth.py` + `extra="forbid"` schemas | Full backend auth/schema suites + `pytest -m critical` |
| **S4** | Zero tokens, service-account JSON, Resend keys, or DB passwords in DB, git, or logs | `.gitignore` (`credentials/`, `.env`) + non-echoing secret scanner + redaction | `scripts/verify-secrets.ps1` + `ws8-evidence.md` inspection |
| **S5** | Non-owned organizer resources masked as HTTP `404` | `get_owned_event` before action | `pytest -m critical` (repo & API 404 masking tests) |
| **S6** | Duplicate registration returns `409 already_registered` and never reveals QR | `register_attendee` check order + `RegistrationReceipt` projection | `pytest -m critical` (`test_register_attendee_check_order_duplicate_before_closed_and_full`) + `V1` |
| **S7** | Check-in atomic once; repeat `already_checked_in`; cross-event `wrong_event` | `claim_check_in` + `check_in_attendee` | `pytest -m critical` + `V4` |
| **S8** | QR payload is canonical UUID4 only — no PII | `is_uuid4_token` + `ensure_qr_png` + `…<last8>` evidence redaction | `V2`/`V4` + `tests/test_qr.py` + `tests/test_check_in_schemas.py` |
| **S9–S10** | Restricted env `CORS_ORIGINS` + `ORGANIZER_ALLOWLIST` enforcement | `Settings` validators + `check_allowlist` | `tests/test_cors.py`, `tests/test_auth_unit.py`, `tests/test_auth_api.py` |
| **S11** | Resend verified domain for arbitrary recipients; console fallback marks `skipped` | `ticket_delivery.deliver_ticket` | `V3` in `ws8-evidence.md` + `tests/test_email_fallback.py` |
| **S12** | Public input normalized (trimmed/lowercased email, string contact number) | `RegistrationCreate` validators | `V1` + `tests/test_validation.py` |
| **D1–D4** | MySQL 8 InnoDB `utf8mb4`, FKs (`ON DELETE CASCADE`), uniques, `CHECK (capacity > 0)` | Alembic revision `001` | `test_fresh_migration.py` on `seminar_registration_test` |
| **D5** | Transactional registration capacity check under `SELECT ... FOR UPDATE` | `lock_event_for_registration` | `pytest -m critical` (`test_register_attendee_serial_final_capacity_contention`) + MySQL thread contention test |
| **D6** | Conditional check-in `UPDATE ... WHERE checked_in_at IS NULL` | `claim_check_in` | `pytest -m critical` (`test_claim_check_in_first_time`, `test_claim_check_in_repeat_preserves_first_timestamp`) |
| **D7** | Alembic is sole schema authority (`head == 001`) | `alembic upgrade head` | `alembic heads` + `test_fresh_migration.py` |
| **D8** | Capacity edits below `registered_count` rejected with `409` | `events.update_event` | `tests/test_events_service.py` in full suite |
| **D9** | `email_status` in `pending\|sent\|failed\|skipped`; email failure never rolls back reg | Post-commit delivery | `V3` + `tests/test_ticket_delivery.py` |
| **D10** | Naive local `DATETIME` (0-fractional seconds) | `.replace(microsecond=0)` | `pytest -m critical` repeat timestamp test + `V4` |
| **D11** | 8-char base62 server-generated slugs with exact-case lookup | `generate_slug` + `public_repo` Python equality guard | `test_fresh_migration.py` (`"K7f2q9ab"` miss vs `"k7f2q9ab"` hit) |
| **§5** | Standard `{code, message}` error envelope and status codes; no stack traces | `app/api/errors.py` | `pytest -m critical` + `tests/test_errors.py` + `V1`/`V4` |
| **§6** | Milestone 1 scope discipline | No M2/M3 features or dependencies | `test_ws8_gate.py` + `git status` review |
| **§7–§8** | M1 Definition of Done & env-only configuration | Full WS8 gate + `README.md` + `specs/context.md` | FR-6 command block all `exit 0` |

*Untouched rules:* None — as the Milestone 1 closing verification gate, WS8 verifies compliance across the entire M1 constitution.

## 4. Manual QA & Exploratory Runbook

1. From `backend/`, run `.venv\Scripts\python -m pytest -m critical` and confirm `6 passed` with zero warnings.
2. With MySQL 8 running locally, set `$env:TEST_DATABASE_URL` to `seminar_registration_test` and run `.venv\Scripts\python -m pytest tests/test_fresh_migration.py` from `backend/`; confirm `2 passed` and empty `seminar_registration_test` afterward.
3. Unset `$env:TEST_DATABASE_URL` and re-run `.venv\Scripts\python -m pytest tests/test_fresh_migration.py -rs`; confirm `1 passed, 1 skipped` (`TEST_DATABASE_URL (MySQL) not set`).
4. From repo root, run `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1`; confirm `[OK] Secret scan passed` and exit code `0`.
5. Inspect `specs/verification/ws8-evidence.md` and confirm V1–V4 are complete, every QR token is redacted as `…<last8>`, and zero secrets or full UUIDs appear.
6. Run `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run lint`, and `npm.cmd --prefix frontend run build` from repo root; confirm all exit `0`.
