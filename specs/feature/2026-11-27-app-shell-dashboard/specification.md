# App Shell & Dashboard — Specification

**Feature folder:** `specs/feature/2026-11-27-app-shell-dashboard/`
**Milestone:** M1 / Frontend UI (supersedes Landing Page UI hero/nav decisions)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

### 1. Context & Motivation
The Landing Page UI suite shipped a logo-only header and two CTAs. The developer now wants one `View the app` button leading into a nav shell and an organizer dashboard. Rather than amending that suite, this feature is the authority for hero/nav behavior and explicitly supersedes its FR-1, FR-2, and FR-6; the earlier suite remains accurate for layout, local SVG, and footer rules.

### 2. Approaches Considered & Decision
- **SELECTED:** Separate feature that overrides the hero CTA, adds the nav shell, and defines the dashboard around typed WS3/WS4 contracts with fixture-backed Vitest tests.
- **Rejected:** Amending the Landing Page UI files (developer chose a new feature); public list of other organizers' events (S5/Axiom 6); Register link (S1); retaining two hero CTAs.

### 3. Goals, Non-goals, Anti-goals
**Goals:** FR-1…FR-7; one entry button, nav shell, own-events dashboard, green checks.
**Non-goals:** attendee accounts, cross-organizer discovery, event CRUD logic, QR/email/check-in, backend endpoints.
**Anti-goals:** exposing other organizers' events; client-side owner guessing; `any` at API boundaries; commits by tasks.

### 4. User Stories
- **US-1** — GIVEN the hero, WHEN a visitor loads `/`, THEN they see one `View the app` button instead of Create Event / View Events.
- **US-2** — GIVEN the app shell, WHEN signed out, THEN nav shows Home/Events centered and `Sign in` right; signed in shows email + `Sign Out`; no Register.
- **US-3** — GIVEN no events, WHEN the organizer opens the dashboard, THEN a centered Create Event action appears and no other organizers' events are shown.
- **US-4** — GIVEN events exist, WHEN the dashboard loads, THEN only that organizer's events appear with status and counts.

### 5. Functional Requirements
- **FR-1** — Hero override: exactly one left-aligned primary button `View the app`; → `/events` when signed in, else `/login` then `/events`. Local SVG right and simple footer remain from the earlier suite.
- **FR-2** — Nav: logo left; centered `Home` → `/` and `Events` → `/events`; right `Sign in` when signed out, organizer email + `Sign Out` when signed in. No Register.
- **FR-3** — `/login` route placeholder for WS3 Google sign-in; preserve return path to `/events`.
- **FR-4** — Dashboard empty state: centered Create Event → `/events/new`; below it an empty "Your events" section. Never show other people's events.
- **FR-5** — Populated state: cards for only the current organizer's events from `GET /api/events` (title, date, status, `registered_count/capacity`, share link). Server owns filtering (S5).
- **FR-6** — Consume WS3 `useAuth()` and WS1 typed API client; attach `Authorization: Bearer <token>`; no `any`.
- **FR-7** — Verification: `npm.cmd run test`, `npm.cmd run lint`, `npm.cmd run build`; Vitest covers hero CTA, nav states, empty state, own-events list, sign-out. Tasks do not commit.

### 6. Non-Functional Requirements
S1 (Google-only auth, no Register), S5/Axiom 6 (own events only), Axiom 7 (env config), Axiom 8 (tests), vanilla CSS, demo scale.

### 7. Acceptance Criteria Checklist
- [ ] Hero has one `View the app` button; old CTAs gone.
- [ ] Nav placement: logo left, Home/Events center, Sign in (or email + Sign Out) right; no Register.
- [ ] Signed-out click → `/login` → `/events`.
- [ ] Empty dashboard centers Create Event; no other-organizer events anywhere.
- [ ] Populated dashboard lists only own events.
- [ ] Build/lint/test green; no commits.
