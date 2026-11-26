# App Shell & Dashboard — Plan (2 days × 3h/day, hard cap 4h)

**Agentic-worker note:** TDD per task: failing test → observed failure → implement → pass. No commits.
**Goal:** Single-entry hero, shared nav shell, and organizer-only dashboard.
**Architecture:** `frontend/src/components/{HeroOverride,AppShell}` + `src/routes/{DashboardPage,LoginPage}` → `useAuth()` → typed API client.
**Tech Stack:** React, TypeScript, Vite, React Router, Vitest, ESLint; `npm.cmd`.
**Spec:** `specs/feature/2026-11-27-app-shell-dashboard/`

### Schedule
| Day | Focus | Tasks | Est. | Deliverable |
|---|---|---|---|---|
| 1 | Hero + shell | 1.1–1.3 | 3h | One CTA, nav states, login handoff |
| 2 | Dashboard | 2.1–2.3 | 3h | Empty state, own-events list, checks |

### Global Constraints
S1, S5, Axioms 6–8. Supersedes Landing Page UI FR-1/FR-2/FR-6 without editing that suite. Consume WS3/WS4 typed contracts; no backend work; no commits.

### Prerequisites
Landing Page UI scaffold present; WS3 `useAuth()` + `/login` contract; WS4 `GET /api/events`; fixtures until endpoints land.

### Review Focus
1. Exactly one hero button.
2. No Register link.
3. Signed-out redirect preserves `/events`.
4. No cross-owner rows in dashboard fixtures.

### Day 1
**Task 1.1 — Hero override (FR-1, US-1):** Files `HeroOverride.tsx`, `hero.test.ts`. Interfaces: Produces = single CTA with target logic. Failing test → FAIL → implement → `npm.cmd run test` PASS.
**Task 1.2 — Nav shell (FR-2, US-2):** Files `AppShell.tsx`, `nav.test.ts`. Produces = nav items + auth control. Failing test → FAIL → implement → PASS.
**Task 1.3 — Login handoff (FR-3, US-2):** Files `LoginPage.tsx`, `redirect.test.ts`. Failing test → FAIL → implement → PASS.
**Day 1 DoD:** nav states correct, one CTA, no Register, tests green.

### Day 2
**Task 2.1 — Empty state (FR-4, US-3):** Files `DashboardPage.tsx`, `dashboard.test.ts`. Failing test → FAIL → implement → PASS.
**Task 2.2 — Own-events list (FR-5, US-4):** Fixture with two owners; assert only current owner's rows render. Failing test → FAIL → implement → PASS.
**Task 2.3 — Checks (FR-6, FR-7):** `npm.cmd run build|lint|test` all PASS; no commits.
**Day 2 DoD:** dashboard correct, checks green, no secrets.
