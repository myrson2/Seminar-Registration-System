# Landing Page UI — Specification

**Feature folder:** `specs/feature/2026-11-26-landing-page-ui/`
**Milestone:** M1 / Frontend UI (consumes WS1 Foundation)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

### 1. Context & Motivation
The WS1 Foundation suite creates the Vite/React/TS skeleton, router, and typed API client. This feature defines the actual first screen a visitor sees: a single-viewport landing page with a logo-only header, left-aligned short description and two CTAs, one local image on the right, and a minimal footer. Organizer screens arrive in WS3/WS4; this suite only supplies the entry point and clearly labeled placeholders.

### 2. Approaches Considered & Decision
- **SELECTED:** One-day UI refinement suite that consumes WS1's scaffold, uses vanilla CSS grid, a local SVG, and placeholder routes for the two CTAs.
- **Rejected:** Nav bar with menu links (hero CTAs already cover both destinations); remote hero images (offline-safe local asset); full organizer UI in this suite (WS3/WS4 owns forms, list, dashboard); backend/auth/DB changes (out of scope); folding into WS1 (developer chose a separate feature).

### 3. Goals, Non-goals, Anti-goals
**Goals:** FR-1…FR-7; one-screen responsive hero; green build/lint/Vitest.
**Non-goals:** Google sign-in, form validation, event list data, dashboard, QR/email/check-in, MySQL.
**Anti-goals:** dead-end CTAs into the 404 route; remote assets; UI-framework dependency; secrets in frontend env.

### 4. User Stories
- **US-1** — GIVEN the landing page, WHEN a visitor loads `/`, THEN they see a logo-only header, short left-aligned description, two left buttons, one right-side image, and a single-line footer without page scrolling.
- **US-2** — GIVEN the two CTAs, WHEN clicked, THEN they navigate to `/events/new` or `/events` and see a labeled placeholder screen, never a "not found" page.
- **US-3** — GIVEN the frontend scaffold, WHEN a developer runs build/lint/test, THEN all pass and `{code,message}` maps to a typed `ApiError`.

### 5. Functional Requirements
- **FR-1** — Header: slim (~56px), logo/wordmark left only; no nav links; no sign-in control in this feature (WS3 adds it).
- **FR-2** — Hero: `100dvh` grid rows `auto 1fr auto`; two-column body; left column short description (≤2 lines) plus two left-aligned buttons: primary filled `Create Event` → `/events/new`, secondary outlined `View Events` → `/events`, min height 44px, 12px gap.
- **FR-3** — Right column: one local `frontend/public/hero.svg` with alt text; no remote images.
- **FR-4** — Footer: one muted copyright line, no links.
- **FR-5** — Responsive: on narrow or short viewports, stack columns and allow internal scroll inside the hero region; never clip content.
- **FR-6** — Routes: `/` landing; `/events/new`, `/events`, `/e/:slug` as labeled "Coming soon" placeholders; `*` not-found placeholder. Consumes WS1 router + `apiClient`.
- **FR-7** — `frontend/.env.example` documents `VITE_API_BASE_URL` only (placeholder, no secret). Verification: `npm.cmd run build` (`tsc -b && vite build`), `npm.cmd run lint`, `npm.cmd run test` (Vitest: one `{code,message}` → typed `ApiError` test). Tasks do not commit; owner commits on a feature branch.

### 6. Non-Functional Requirements
Vanilla CSS only; accessible contrast and focus rings; offline-safe assets; demo scale; env-only config (Axiom 7); tests part of done (Axiom 8); no Docker/queues (Axiom 5); no secrets in frontend (S4).

### 7. Acceptance Criteria Checklist
- [ ] `/` fits one viewport; no page scroll at 1366×768.
- [ ] Header logo only; hero text/buttons left; one local SVG right; footer one line.
- [ ] Both CTAs open labeled placeholders; `*` remains distinct.
- [ ] Narrow/short viewport stacks with internal scroll, no clipping.
- [ ] `npm.cmd run build|lint|test` all pass; one typed `ApiError` test.
- [ ] `frontend/.env.example` has placeholder only; no secrets; no commits.
