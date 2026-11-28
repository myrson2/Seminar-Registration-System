# Day 1 Execution Brief: Landing Page UI

**Feature Folder:** `specs/feature/2026-11-26-landing-page-ui/`
**Assignee:** agentic worker · **Role:** Frontend implementation, test-first
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md), [tech-stack](../../tech-stack.md), [roadmap](../../roadmap.md), [plan.md](plan.md)

**Lead Architect's Note:** Consume WS1's router and typed client. No backend, auth, DB, nav menu, or commits. Verify with `npm.cmd`.

### Task 1.1 — Routes & placeholders (FR-6, FR-7, US-2)
**Objective:** CTAs lead to labeled placeholders, never 404.
**Invariants:** Axiom 5, milestone scope; no business logic in components.
**Files:** `src/routes/LandingPage.tsx`, `src/routes/PlaceholderPage.tsx`, `src/routes/index.ts`, `src/App.tsx`, `frontend/.env.example`.
**Requirements:** five routes exactly `/`, `/events/new`, `/events`, `/e/:slug`, `*`; CTA targets exact.
**Edge cases:** unknown path distinct from placeholders; env placeholder only.
**Steps:** Vitest route test → FAIL → implement → `npm.cmd run test` PASS.

### Task 1.2 — Header, hero, image (FR-1, FR-2, FR-3, US-1)
**Objective:** One-screen left-aligned hero with local right image.
**Invariants:** Axiom 7, S4; vanilla CSS; no remote assets.
**Files:** `SiteHeader.tsx`, `Hero.tsx`, `public/hero.svg`, `src/index.css`.
**Requirements:** logo only; ≤2-line description; two left buttons; `100dvh` grid; local SVG with alt.
**Edge cases:** 1366×768 no scroll; short/narrow stacks with internal scroll; focus states visible.
**Steps:** CSS/token test → FAIL → implement → `npm.cmd run test` PASS.

### Task 1.3 — Footer & typed API error (FR-4, FR-7, US-1, US-3)
**Objective:** Minimal footer and typed error mapping.
**Invariants:** S9, no `any` at API boundaries.
**Files:** `SiteFooter.tsx`, `apiClient.test.ts`, `apiClient.ts`.
**Requirements:** one muted copyright line, no links; `ApiError` has `code`/`message`.
**Edge cases:** validation error body; missing message; no stack trace leaked.
**Steps:** Vitest test → FAIL → implement → `npm.cmd run test` PASS.

### Task 1.4 — Checks (FR-7, US-3)
- [ ] `npm.cmd run build` PASS.
- [ ] `npm.cmd run lint` PASS.
- [ ] `npm.cmd run test` PASS.
- [ ] Viewport QA done; no secrets; no commits.

**Day 1 Definition of Done:** all checks green, hero matches agreed layout, CTAs land on placeholders, owner commits on a feature branch.
