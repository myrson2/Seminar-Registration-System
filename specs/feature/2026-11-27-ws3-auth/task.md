# Day 1 Execution Brief: WS3 Backend Auth Core

**Feature Folder:** `specs/feature/2026-11-27-ws3-auth/`
**Assignee:** Developer / Agentic Worker
**Role:** Backend & Security Engineer
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [specification](./specification.md) · [plan](./plan.md) · [implementation](./implementation.md)

## Lead Architect's Note

Today you implement the core authentication gateway (`get_current_organizer`) and allowlist evaluation. Follow strict security invariants: organizer identity comes exclusively from verified token claims (S3), never from bodies or headers; tokens are never stored in MySQL (S4); emails are trimmed and lowercased before comparison (S12). Use test dependency stubs for Firebase Admin token verification — zero live network requests.

## Task 1 — Settings & Error Code Registration

**Objective:** Configure allowlist and service account settings, register 403 status.
**Invariants:** S10, §5, Axiom 7.
**Files:**
- Modify: `backend/requirements.txt`
- Modify: `backend/app/core/config.py`
- Modify: `backend/app/api/errors.py`
- Test: `backend/tests/test_settings.py`

**Edge cases to cover:**
- [x] `ORGANIZER_ALLOWLIST` parses comma-separated string, trimming spaces and lowercasing.
- [x] Empty `ORGANIZER_ALLOWLIST` parses to `[]`.
- [x] Status mapping `STATUS_BY_CODE["organizer_not_allowed"] = 403`.

## Task 2 — Pure Allowlist & Token Verifier

**Objective:** Implement email allowlist check and lazy Firebase Admin initialization.
**Invariants:** S10, S12.
**Files:**
- Create: `backend/app/core/firebase.py`
- Create: `backend/app/core/auth.py`
- Test: `backend/tests/test_auth_unit.py`

**Edge cases to cover:**
- [x] Empty allowlist permits all emails.
- [x] Populated allowlist permits case-insensitive matching (`"User@Test.com "` matches `"user@test.com"`).
- [x] Populated allowlist rejects unauthorized email.

## Task 3 — `get_current_organizer` & `GET /api/auth/me`

**Objective:** Secure endpoint and shared dependency with idempotent upsert.
**Invariants:** S1, S2, S3, S4, D3.
**Files:**
- Modify: `backend/app/core/auth.py`
- Create: `backend/app/api/auth.py`
- Modify: `backend/app/main.py`
- Test: `backend/tests/test_auth_api.py`

**Edge cases to cover:**
- [x] Missing header -> 401 `invalid_token`.
- [x] Malformed header -> 401 `invalid_token`.
- [x] Token with `email_verified=False` -> 401 `invalid_token`.
- [x] Token with email not in allowlist -> 403 `organizer_not_allowed`.
- [x] Valid token -> inserts row in `organizers`, returns 200 `{ "id": 1, "email": "..." }`.
- [x] Repeated calls with same `firebase_uid` -> updates existing row, does not duplicate.

## Day 1 Definition of Done

- [x] All tests in `backend/tests/test_auth_api.py` pass.
- [x] Full backend pytest suite passes with 0 regressions.
- [x] No git commits made.
