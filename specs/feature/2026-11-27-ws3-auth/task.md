# Day 2 Execution Brief: Frontend Auth & Protected Routes

**Feature Folder:** `specs/feature/2026-11-27-ws3-auth/`
**Assignee:** Developer / Agentic Worker
**Role:** Frontend & Security Engineer
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [specification](./specification.md) · [plan](./plan.md) · [implementation](./implementation.md)

## Lead Architect's Note

Today completes the full WS3 authentication loop. You will configure the Firebase client SDK, implement `AuthContext` to manage in-memory organizer auth state (S4: never localStorage), build the `/login` route with Google popup authentication, protect organizer routes (`/events`, `/events/new`) by redirecting unauthenticated users to `/login?next=...`, and surface the authenticated organizer's email and Sign Out button in `SiteHeader`.

## Task 4 — Firebase Client SDK & AuthContext (T4)

**Objective:** Install Firebase SDK and implement `AuthProvider`/`useAuth()`.
**Invariants:** S1, S4 (in-memory token only, no localStorage).
**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/src/lib/firebase.ts`
- Create: `frontend/src/context/AuthContext.tsx`
- Create: `frontend/src/context/AuthContext.test.tsx`

**Edge cases to cover:**
- [x] In-memory token management: token is held in React state / memory, never written to `localStorage`.
- [x] `useAuth()` throws error if used outside `AuthProvider`.
- [x] `loginWithGoogle` triggers `signInWithPopup(auth, provider)`.
- [x] `logout` calls `signOut(auth)`.

## Task 5 — Login Page & Protected Route Guard (T5)

**Objective:** Dedicated `/login` page and route protection.
**Invariants:** S1, S2, US-1, US-2, US-3.
**Files:**
- Create: `frontend/src/routes/LoginPage.tsx`
- Create: `frontend/src/components/ProtectedRoute.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/routes/routes.test.ts`
- Modify: `frontend/.env.example`

**Edge cases to cover:**
- [x] Route `/login` mounted.
- [x] Unauthenticated visitor accessing `/events` or `/events/new` is redirected to `/login?next=<encoded_path>`.
- [x] Successful Google login redirects to `next` query parameter if present, or defaults to `/events`.
- [x] 403 `organizer_not_allowed` displays friendly access denied message ("Your email is not authorized as an organizer").

## Task 6 — Header Account Bar & API Client Token Injection (T6)

**Objective:** Surface account state on protected pages and support Bearer token in `apiFetch`.
**Invariants:** S2, S3, S4, FR-6, FR-7.
**Files:**
- Modify: `frontend/src/components/SiteHeader.tsx`
- Modify: `frontend/src/api/client.ts`
- Modify: `frontend/src/lib/apiClient.ts`
- Modify: `frontend/src/api/client.test.ts`

**Edge cases to cover:**
- [x] `apiFetch` accepts optional `token` in options and attaches `Authorization: Bearer <token>`.
- [x] Public landing page (`/`) header remains logo-only (no sign-in or account buttons per Landing Page UI FR-1).
- [x] Protected/organizer pages display organizer email and a "Sign Out" button.

## Day 2 Definition of Done

- [x] Firebase SDK installed and `AuthContext` working.
- [x] `/login` and `ProtectedRoute` implemented and covered by Vitest tests.
- [x] All frontend tests (`npm.cmd run test`) pass.
- [x] `npm.cmd run lint` and `npm.cmd run build` pass clean with zero errors.
- [x] Git state remains clean (no commits).
