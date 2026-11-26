# WS3 Auth — Specification

**Feature folder:** `specs/feature/2026-11-27-ws3-auth/`
**Milestone:** M1 — Workstream WS3 (Auth: Organizer Google Login & Allowlist)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Context & Motivation

WS1 Foundation established the FastAPI application skeleton, error envelopes, and frontend scaffold.
WS2 Data Layer established the `organizers` table with unique constraints on `firebase_uid` and `email` (D3).
Per [specs/roadmap.md](../../roadmap.md) (WS3), this workstream delivers the complete authentication layer for organizers:
- **Backend:** Firebase Admin SDK initialization, `get_current_organizer` dependency (S2), allowlist enforcement (S10), `GET /api/auth/me`, and idempotent upsert into the `organizers` table.
- **Frontend:** Firebase JS SDK client, Google Sign-In popup, `AuthProvider`/`useAuth()`, memory-only token storage, `/login` route, protected route wrapper, and header account bar.

Attendees never authenticate; authentication applies strictly to organizers (S1).

## 2. Approaches Considered & Decision

| Approach | Summary | Verdict |
|---|---|---|
| **A. Firebase Auth + Server-Side Admin Verification + Allowlist** | Organizer authenticates via Google in Firebase client SDK. ID token is sent via `Authorization: Bearer <token>`. Backend verifies token with `firebase-admin`, ensures `email_verified`, checks `ORGANIZER_ALLOWLIST`, and upserts `organizers`. | **SELECTED** — Directly fulfills S1, S2, S3, S10, and D3. |
| B. Custom JWT or password auth in MySQL | Issue session cookies or local JWTs via email/password. | Rejected — Violates Constitution S1 ("Firebase Auth is the only authentication mechanism") and Tech-Stack rejected alternatives. |
| C. Env-driven mock auth flag in production code | Allow an env flag like `AUTH_MOCK=true` to bypass Firebase in app handlers. | Rejected — Violates S1/S2 invariants. Pure test stubs and FastAPI `dependency_overrides` must be used in tests instead. |

**Constitutional Amendment (§9):**
Under explicit user approval, [specs/constitution.md](../../constitution.md) §5 status table is amended to formally include:
- `403` — `organizer_not_allowed` (Verified email is not in `ORGANIZER_ALLOWLIST`).

## 3. Goals, Non-goals, Anti-goals

**Goals:**
- Lazy singleton initialization of `firebase-admin` from `FIREBASE_SERVICE_ACCOUNT_JSON` or path; unconfigured service account leaves public endpoints operational and returns 500 on protected endpoints.
- Pure `check_allowlist(email: str, allowlist: list[str] | None) -> bool` normalizing emails (trimmed and lowercased per S12).
- Shared FastAPI dependency `get_current_organizer` (S2):
  - Validates `Authorization: Bearer <token>` header.
  - Verifies token with `firebase-admin`.
  - Rejects unverified email (`email_verified is not True`) with `401 invalid_token`.
  - Enforces allowlist: unlisted email returns `403 organizer_not_allowed`.
  - Idempotently creates or updates the organizer row in `organizers` table (D3).
- Endpoint `GET /api/auth/me` returning `200 { "id": int, "email": str }`.
- Frontend Firebase client setup using `VITE_FIREBASE_*` config.
- `AuthProvider` and `useAuth()` hook keeping ID token in memory only (never localStorage).
- `/login` page with Google Sign-In popup button and redirect to `?next=...` on success.
- Protected route component redirecting unauthenticated visitors to `/login?next=...`.
- Header account bar on protected pages displaying organizer email and Sign Out button.

**Non-goals:**
- Attendee accounts or attendee login (S1).
- Event creation or management endpoints (WS4).
- Password or email-link authentication providers.

**Anti-goals:**
- Storing ID tokens, refresh tokens, or service account JSON in MySQL, git, or localStorage (S4).
- Reading organizer identity from request query, body, or custom headers (S3).
- Env-driven auth bypasses in production backend code.

## 4. User Stories

- **US-1** GIVEN an unauthenticated visitor, WHEN they navigate to a protected route (e.g. `/events`), THEN they are redirected to `/login?next=/events`.
- **US-2** GIVEN an organizer on the `/login` page, WHEN they click "Sign in with Google" and authenticate with an allowed email, THEN they are redirected to the destination page and see their email in the account bar.
- **US-3** GIVEN an organizer whose email is not on `ORGANIZER_ALLOWLIST`, WHEN they sign in, THEN the backend returns `403 organizer_not_allowed` and the frontend displays a clear access denied notification.
- **US-4** GIVEN an organizer with an unverified email, WHEN they attempt to access protected endpoints, THEN the backend returns `401 invalid_token`.
- **US-5** GIVEN an allowed organizer authenticating for the first time or subsequently, WHEN `get_current_organizer` runs, THEN their row in `organizers` is idempotently inserted or updated without duplicate key collisions.

## 5. Functional Requirements

- **FR-1 Settings & Firebase Admin Initialization.**
  - `backend/app/core/config.py`: Add `firebase_service_account_json: str | None = None` and `organizer_allowlist: Annotated[list[str], NoDecode] = []`.
  - Parse `ORGANIZER_ALLOWLIST` as comma-separated trimmed lowercased emails.
  - `backend/app/core/firebase.py`: Lazy initialization helper `get_firebase_app()`. If credentials not provided, protected auth calls raise `DomainError("firebase_not_configured", ...)` mapping to 500.
- **FR-2 Allowlist Evaluation.**
  - `backend/app/core/auth.py`: Pure function `check_allowlist(email: str, allowlist: list[str]) -> bool`.
  - Normalizes email (`email.strip().lower()`). If `allowlist` is empty, all verified emails are allowed. If non-empty, checks membership.
- **FR-3 `get_current_organizer` Dependency (S2, S3).**
  - Extracts Bearer token from `Authorization` header. If missing/malformed -> `401 invalid_token`.
  - Verifies token via Firebase Admin. If verification fails -> `401 invalid_token`.
  - Checks `token.get("email_verified") is True`. If false -> `401 invalid_token`.
  - Calls `check_allowlist(email, settings.organizer_allowlist)`. If false -> `403 organizer_not_allowed`.
  - Query/Upsert: Checks `organizers` for `firebase_uid`. If exists, updates `email` if changed; if not, inserts new `Organizer(firebase_uid=uid, email=email)`. Commits and returns the `Organizer` instance.
- **FR-4 `GET /api/auth/me` Endpoint.**
  - Route mounted at `/api/auth/me`.
  - Protected by `Depends(get_current_organizer)`.
  - Returns `200 { "id": organizer.id, "email": organizer.email }`.
- **FR-5 Frontend Firebase Client.**
  - `frontend/src/lib/firebase.ts`: Initializes Firebase app and `GoogleAuthProvider` from `import.meta.env.VITE_FIREBASE_*`.
  - `frontend/.env.example`: Documents `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`.
- **FR-6 Frontend Auth Context & Memory Token.**
  - `frontend/src/context/AuthContext.tsx`: Provides `user: { email: string, uid: string } | null`, `token: string | null`, `loginWithGoogle()`, `logout()`.
  - Token kept in React state / SDK memory only.
  - Updates `frontend/src/api/client.ts` to support optional Bearer token injection.
- **FR-7 Protected Route Guard & Login Screen.**
  - `frontend/src/components/ProtectedRoute.tsx`: Checks `user`. If loading, shows spinner/placeholder; if null, redirects to `/login?next=...`.
  - `frontend/src/routes/LoginPage.tsx`: Clean login card with Google Sign-In button and error feedback.
  - `frontend/src/components/SiteHeader.tsx`: Shows organizer email and "Sign Out" button when authenticated on protected pages, while keeping public landing page slim and logo-only.

## 6. Non-Functional Requirements

- **Security & Privacy:** S1 (Firebase Auth only), S2 (`get_current_organizer` shared dependency), S3 (identity only from token claims), S4 (no tokens in DB/logs/localStorage), S10 (allowlist).
- **Error Semantics:** Uniform `{ "code": str, "message": str }` error body (§5).
- **Testing:** Zero external network calls in automated test suites; tests use dependency overrides and mocked verifiers.

## 7. Acceptance Criteria Checklist

- [ ] Missing or invalid `Authorization` header returns `401 invalid_token`.
- [ ] Token with `email_verified=False` returns `401 invalid_token`.
- [ ] Token with email not in `ORGANIZER_ALLOWLIST` returns `403 organizer_not_allowed`.
- [ ] Valid allowed token upserts `organizers` table idempotently and returns `200 { id, email }`.
- [ ] `GET /api/auth/me` returns 200 with current organizer profile.
- [ ] Frontend `/login` triggers Google popup and updates in-memory auth state.
- [ ] Unauthenticated visitor to protected route is redirected to `/login?next=...`.
- [ ] Authenticated organizer sees email and Sign Out button on protected pages.
- [ ] All backend (`pytest`) and frontend (`vitest`, `lint`, `build`) checks pass 100%.
