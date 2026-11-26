# WS3 Auth — Implementation Plan (2 days × 3h, hard cap 4h/day)

> **For agentic workers:** execute one task at a time, in order. Each step is a red → green vertical slice: one failing test, minimal code to pass, next test. Do not commit; the owner commits on a feature branch.

**Goal:** Deliver organizer authentication with Firebase Admin, allowlist check, `GET /api/auth/me`, and frontend Google login with protected routes.
**Architecture:** `backend/app/core/auth.py` + `backend/app/api/auth.py` -> `backend/app/models/organizer.py`; `frontend/src/context/AuthContext.tsx` + `frontend/src/routes/LoginPage.tsx`.
**Tech Stack:** Python 3.14 · FastAPI 0.165.0 · firebase-admin 7.8.0 · React 19.3.1 · Firebase JS SDK 13.4.0 · Vitest · Pytest.
**Spec:** [specs/feature/2026-11-27-ws3-auth/](./specification.md)

## Schedule

| Day | Focus Area | Tasks Included | Est. Time | Deliverable |
|---|---|---|---|---|
| 1 | Backend Auth Core | T1 Dependencies & Settings · T2 Pure Allowlist & Token Verifier · T3 `get_current_organizer` & `GET /api/auth/me` | 3h | Authenticated dependency and endpoint, full pytest coverage |
| 2 | Frontend Auth & Guard | T4 Firebase JS & AuthContext · T5 Login Route & Protected Guard · T6 Header Account Bar & Integration | 3h | Google login, protected route redirection, full Vitest & build coverage |

## Global Constraints

- Constitution: Axioms 2, 5, 7, 8; S1, S2, S3, S4, S10, S12; D3; §5 status codes.
- No live network calls to Google in automated tests.
- Tokens stored in memory only (no localStorage).
- Tasks do not commit to git.

---

## Day 1: Backend Auth Core

### T1 — Dependencies & Settings

**Files:** Modify `backend/requirements.txt` (add `firebase-admin==7.8.0`), `backend/app/core/config.py`, `backend/app/api/errors.py`. Test in `backend/tests/test_settings.py`.
**Interfaces:**
- Produces: `Settings.firebase_service_account_json`, `Settings.organizer_allowlist`, status mapping `organizer_not_allowed -> 403`.

- [x] Write failing test in `test_settings.py` verifying `organizer_allowlist` comma-splitting, trimming, and lowercasing.
- [x] Implement settings additions in `app/core/config.py`.
- [x] Register `STATUS_BY_CODE["organizer_not_allowed"] = 403` in `app/api/errors.py`.
- [x] Run pytest -> PASS.

### T2 — Pure Allowlist & Token Verification Helpers

**Files:** Create `backend/app/core/auth.py`, `backend/app/core/firebase.py`. Test in `backend/tests/test_auth_unit.py`.
**Interfaces:**
- Produces: `check_allowlist(email: str, allowlist: list[str]) -> bool`, `verify_firebase_token(token: str) -> dict`.

- [x] Write failing tests for `check_allowlist`:
  - Empty allowlist allows any email.
  - Non-empty allowlist checks normalized email.
  - Whitespace and case-insensitive matching.
- [x] Implement `check_allowlist` in `app/core/auth.py`.
- [x] Implement lazy `get_firebase_app()` and `verify_firebase_token` in `app/core/firebase.py`.
- [x] Run pytest -> PASS.

### T3 — `get_current_organizer` Dependency & `GET /api/auth/me`

**Files:** Create `backend/app/api/auth.py`. Modify `backend/app/core/auth.py`, `backend/app/main.py`. Test in `backend/tests/test_auth_api.py`.
**Interfaces:**
- Produces: `get_current_organizer(request, db)` dependency, router `router` with `GET /api/auth/me`.

- [x] Write failing API tests:
  - Missing `Authorization` header -> 401 `invalid_token`.
  - Malformed header (not Bearer) -> 401 `invalid_token`.
  - `email_verified=False` in token claims -> 401 `invalid_token`.
  - Email not in `ORGANIZER_ALLOWLIST` -> 403 `organizer_not_allowed`.
  - Valid token -> upserts `Organizer` in DB and returns 200 `{ "id": int, "email": str }`.
  - Idempotency: calling `GET /api/auth/me` twice updates `updated_at` without duplicating rows.
- [x] Implement `get_current_organizer` in `app/core/auth.py` and route in `app/api/auth.py`.
- [x] Mount `auth_router` in `app/main.py` under `/api`.
- [x] Run pytest -> PASS.

---

## Day 2: Frontend Auth & Protected Routes

### T4 — Firebase Client SDK & AuthContext

**Files:** Modify `frontend/package.json` (add `firebase==13.4.0`). Create `frontend/src/lib/firebase.ts`, `frontend/src/context/AuthContext.tsx`, `frontend/src/context/AuthContext.test.tsx`.
**Interfaces:**
- Produces: `AuthProvider`, `useAuth()` hook with `user`, `token`, `loginWithGoogle`, `logout`.

- [x] Install `firebase` dependency.
- [x] Write failing test for `AuthProvider` and `useAuth` hook state transitions.
- [x] Implement `src/lib/firebase.ts` with lazy auth instance.
- [x] Implement `src/context/AuthContext.tsx`.
- [x] Run `npm.cmd run test` -> PASS.

### T5 — Login Page & Protected Route Guard

**Files:** Create `frontend/src/routes/LoginPage.tsx`, `frontend/src/components/ProtectedRoute.tsx`. Modify `frontend/src/App.tsx`, `frontend/src/routes/routes.test.ts`.
**Interfaces:**
- Produces: Route `/login`, `ProtectedRoute` wrapper component.

- [x] Write failing test in `routes.test.ts` asserting `/login` route exists and protected routes redirect unauthenticated users.
- [x] Implement `LoginPage.tsx` with Google popup button and error display (including allowlist 403 rejection message).
- [x] Implement `ProtectedRoute.tsx` redirecting to `/login?next=...`.
- [x] Wrap placeholder routes `/events/new` and `/events` with `ProtectedRoute`.
- [x] Run `npm.cmd run test` -> PASS.

### T6 — Header Account Bar & API Client Token Injection

**Files:** Modify `frontend/src/components/SiteHeader.tsx`, `frontend/src/api/client.ts`, `frontend/src/lib/apiClient.ts`. Test in `frontend/src/api/client.test.ts`.
**Interfaces:**
- Produces: Header account bar with user email and Sign Out; `apiFetch` with automatic Bearer token support.

- [x] Write test verifying `apiFetch` adds `Authorization: Bearer <token>` when token is provided.
- [x] Implement token injection in `client.ts`.
- [x] Update `SiteHeader.tsx` to render user email and Sign Out button when authenticated on protected pages.
- [x] Run `npm.cmd run test`, `npm.cmd run lint`, `npm.cmd run build` -> all PASS.
