# Day 1 Execution Brief: Frontend UI Polish

**Feature Folder:** `specs/feature/2026-11-28-frontend-ui-polish/`
**Assignee:** agentic worker
**Role:** Lead frontend implementer (vanilla CSS, no new dependencies)
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [specification](./specification.md) · [plan](./plan.md) · [implementation](./implementation.md) · [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md)

## Lead Architect's Note
This is a presentation-only refactor. Preserve every class name in specification FR-4, every visible string, every route, and the `PublicShell` anonymity. No commits — the owner commits on a feature branch. Frontend gates only: `npm.cmd --prefix frontend run test|lint|build`.

## Task T1 — Tokens, layering, and contract tests (FR-1, FR-2, FR-4, FR-11, US-1, US-6)
**Objective:** Establish the single token source of truth and lock the legacy class contract before any TSX changes.
**Architectural Invariants & Constraints:** Axiom 5 (no deps), Axiom 8/§7 (tests part of done), `tech-stack.md:12` (vanilla CSS), FR-1/FR-4 exact names. No commits.
**Files to Create/Modify:** Create `frontend/src/styles.test.ts`; modify `frontend/src/index.css`.
**Specification & Interface Requirements:** Consumes existing `:root` at `index.css:1-9` and selectors at `index.css:38-409`. Produces expanded token block, layered stylesheet, `assertTokenContract()`.
**Edge Cases You Must Cover:**
- [ ] The original seven token lines remain byte-identical.
- [ ] Every FR-3 class name and FR-4 legacy selector is present.
- [ ] No hex literal occurs outside the `:root` block.
- [ ] `.dashboard__empty`, `hero__btn`, `hero__btn--primary`, `app-shell__left/nav/auth` all still resolve.
**Step-by-Step Execution Plan:**
1. Write failing `styles.test.ts` assertions.
2. `npm.cmd --prefix frontend run test` → FAIL (missing tokens/selectors).
3. Implement FR-1 token block and FR-2 ordering; convert legacy hex to tokens.
4. `npm.cmd --prefix frontend run test` → PASS; `npm.cmd --prefix frontend run build` → PASS.

## Task T2 — Shared classes and inline-style extraction (FR-3, FR-5, FR-10, FR-11, US-2, US-3, US-5)
**Objective:** Replace all 122 inline style objects with composable classes without altering markup order, copy, or props.
**Architectural Invariants & Constraints:** S1/Axiom 6 (public shell anonymity), S4/Axiom 7 (no secrets/env), FR-4 class preservation, no `jsdom`, no Testing Library. No commits.
**Files to Create/Modify:** Modify `frontend/src/index.css`, seven route files listed in plan T2, and `frontend/src/styles.test.ts`.
**Specification & Interface Requirements:** Consumes T1 tokens. Produces FR-3 classes; zero `style=` attributes in SSR output; unchanged route props and strings.
**Edge Cases You Must Cover:**
- [ ] `inputStyle` constant removed from `PublicEventPage.tsx`; all four inputs use `field__input`.
- [ ] `hero__btn--primary` still present on every primary button; `--secondary` on secondary.
- [ ] `already_checked_in` amber and `checked_in` green badges remain distinct.
- [ ] `PublicShell` renders no `Sign in`, organizer email, or `Sign Out`.
- [ ] `role="alert"` and `role="status"` occurrences remain at their original sites.
**Step-by-Step Execution Plan:**
1. Extend `styles.test.ts` with per-route `renderToString` assertions (no `style=`, original classes present).
2. `npm.cmd --prefix frontend run test` → FAIL.
3. Add FR-3 classes grouped with legacy selectors; replace inline styles with `className`; add `:disabled` styling.
4. `npm.cmd --prefix frontend run test` → PASS; `npm.cmd --prefix frontend run lint` → PASS.

## Task T3 — Accessibility attributes, responsive layer, full verification (FR-6, FR-7, FR-8, FR-9, FR-12, FR-13, US-2…US-6)
**Objective:** Close the label/header/status announcement gaps and prove the 620px layout without changing behavior.
**Architectural Invariants & Constraints:** Axioms 1–4 (no data/state changes), S5 (no ownership/API changes), §7 quality gate, FR-8 no dark mode, FR-13 no copy/route changes. No commits.
**Files to Create/Modify:** Modify `CreateEventPage.tsx`, `PublicEventPage.tsx`, `EventAttendeesPage.tsx`, `CheckInPage.tsx`, `index.css`, their four test files, and `styles.test.ts`.
**Specification & Interface Requirements:** Consumes T2 class-driven routes. Produces ten label pairs, scoped headers + caption, check-in status announcement, 620px media block.
**Edge Cases You Must Cover:**
- [ ] Six create-event ids: `title`, `description`, `location`, `starts_at`, `ends_at`, `capacity` — each has a matching `htmlFor`.
- [ ] Four public ids: `full_name`, `email`, `organization`, `contact_number` — each has a matching `htmlFor`.
- [ ] Six `<th scope="col">` and one `.visually-hidden` caption in the attendees table.
- [ ] Check-in result has `role="status"` and `aria-live="polite"`; no `qr_token` rendered.
- [ ] Original media query `(max-width: 800px), (max-height: 700px)` behavior unchanged; new 620px query present.
- [ ] No new dependency, no dark-mode block, no `<title>`/copy/route/env change.
**Step-by-Step Execution Plan:**
1. Add failing tests for attributes and shell layout rules.
2. `npm.cmd --prefix frontend run test` → FAIL.
3. Add only FR-6 attributes and the FR-7 media block.
4. `npm.cmd --prefix frontend run test` → PASS; `npm.cmd --prefix frontend run lint` → PASS; `npm.cmd --prefix frontend run build` → PASS.

## Day 1 Definition of Done
- [ ] All specification acceptance checkboxes checked.
- [ ] `npm.cmd --prefix frontend run test`, `lint`, `build` green with zero warnings.
- [ ] Manual QA recorded at 1366×768 and 390×844; no inline styles in DevTools on the seven refactored routes.
- [ ] No commits; clean handoff to owner on the feature branch.
