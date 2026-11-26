# Day 1 Execution Brief: Hero & App Shell

**Feature Folder:** `specs/feature/2026-11-27-app-shell-dashboard/`
**Assignee:** agentic worker · **Role:** Frontend implementation, test-first
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md), [tech-stack](../../tech-stack.md), [roadmap](../../roadmap.md), [plan.md](plan.md)

**Lead Architect's Note:** Do not edit the Landing Page UI suite; this suite is authoritative for hero/nav. No Register link, no other-organizer events, no commits.

### Task 1.1 — Hero override (FR-1, US-1)
**Objective:** Replace two CTAs with one `View the app`.
**Invariants:** Supersession rule; Axiom 5.
**Files:** `HeroOverride.tsx`, `hero.test.ts`.
**Edge cases:** signed-in target `/events`; signed-out target `/login`; old labels absent.
**Steps:** failing test → FAIL → implement → `npm.cmd run test` PASS.

### Task 1.2 — Nav shell (FR-2, US-2)
**Objective:** logo left, Home/Events center, auth control right.
**Invariants:** S1 (no Register), S9.
**Files:** `AppShell.tsx`, `nav.test.ts`.
**Edge cases:** signed out shows `Sign in`; signed in shows email + `Sign Out`; no third link.
**Steps:** failing test → FAIL → implement → PASS.

### Task 1.3 — Login handoff (FR-3, US-2)
**Objective:** preserve `/events` return path.
**Invariants:** S1; no attendee registration.
**Files:** `LoginPage.tsx`, `redirect.test.ts`.
**Edge cases:** direct `/events` while signed out; back navigation.
**Steps:** failing test → FAIL → implement → PASS.

**Day 1 Definition of Done:** one hero button, correct nav states, redirect works, no Register, all checks green, no commits.
