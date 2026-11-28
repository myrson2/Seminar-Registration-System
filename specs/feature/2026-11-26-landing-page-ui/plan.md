# Landing Page UI — Plan (1 day × 3h, hard cap 4h)

**Agentic-worker note:** TDD cycle per task: failing test → observed failure → implement → passing test. No commits; owner commits on a feature branch.
**Goal:** Deliver the agreed landing screen and placeholder destinations on top of WS1's scaffold.
**Architecture:** `frontend/src/routes` (landing + placeholders) → shared `lib/apiClient` from WS1; vanilla CSS; local SVG.
**Tech Stack:** React 19.3.1, TypeScript 7.0.2, Vite 8.3.8, React Router 7.18.6, Vitest, ESLint; commands via `npm.cmd`.
**Spec:** `specs/feature/2026-11-26-landing-page-ui/`

### Schedule
| Day | Focus | Tasks | Est. | Deliverable |
|---|---|---|---|---|
| 1 | Landing screen | 1.1–1.4 | 3h | One-screen hero, placeholders, green frontend checks |

### Global Constraints
Axioms 5, 7, 8; S4, S9; M1 scope only. Consume WS1's `apiClient` and router. No backend, auth, DB, or business logic in components. No task commits.

### Prerequisites
WS1 Foundation scaffold present (`frontend/` with Vite, router, typed API client). Owner supplies `frontend/.env` from `.env.example` if API calls are exercised manually.

### Review Focus
1. CTAs must not land on `*` — route test.
2. No page scroll on standard desktop viewport — manual QA.
3. Short/narrow viewport stacks and scrolls internally — manual QA.
4. `{code,message}` → typed `ApiError` — Vitest.

### Day 1

**Task 1.1 — Routes & placeholders (FR-6, FR-7, US-2)**
Files: Create `src/routes/LandingPage.tsx`, `src/routes/PlaceholderPage.tsx`, `src/routes/index.ts`, `frontend/.env.example`; Modify `src/App.tsx`.
Interfaces: Consumes = WS1 router; Produces = `routes` with paths `/`, `/events/new`, `/events`, `/e/:slug`, `*`.
- [ ] Write Vitest route-config test asserting five paths and CTA targets → FAILS.
- [ ] Observe failure.
- [ ] Create components/routes with "Coming soon" placeholders and env placeholder.
- [ ] `npm.cmd run test` PASSES.

**Task 1.2 — Header, hero, image (FR-1, FR-2, FR-3, US-1)**
Files: Create `src/components/SiteHeader.tsx`, `src/components/Hero.tsx`, `public/hero.svg`; Modify `src/index.css`.
Interfaces: Produces = `Hero` with two buttons; CSS grid `100dvh`.
- [ ] Write a small CSS/token assertion test (grid rows, button labels) → FAILS.
- [ ] Observe failure.
- [ ] Implement logo-only header, left-aligned hero copy + buttons, local SVG, vanilla CSS.
- [ ] `npm.cmd run test` PASSES.

**Task 1.3 — Footer & API error mapping (FR-4, FR-7, US-1, US-3)**
Files: Create `src/components/SiteFooter.tsx`, `src/lib/apiClient.test.ts`; Modify `src/lib/apiClient.ts` if needed.
Interfaces: Consumes = WS1 `parseApiError`; Produces = typed `ApiError` from `{code,message}`.
- [ ] Write Vitest test for `{ "code":"validation_error","message":"Invalid request" }` → typed `ApiError` → FAILS.
- [ ] Observe failure.
- [ ] Add footer; ensure `ApiError` has `code`/`message` fields and no `any`.
- [ ] `npm.cmd run test` PASSES.

**Task 1.4 — Checks & DoD (FR-7, US-3)**
- [ ] `npm.cmd run build` PASSES.
- [ ] `npm.cmd run lint` PASSES.
- [ ] `npm.cmd run test` PASSES.
- [ ] Manual viewport QA recorded; `git status` clean except intended files; no commits.

**Day 1 Definition of Done:** all checks green; one-screen hero verified; CTAs resolve to placeholders; no secrets; owner commits on feature branch.
