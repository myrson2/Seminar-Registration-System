# Frontend UI Polish — Implementation Plan (1 day × 3h, hard cap 4h)

> **Agentic worker:** every task follows write failing test → observe FAIL → implement → verify PASS. Do not commit; the owner commits on a feature branch.

**Feature folder:** `specs/feature/2026-11-28-frontend-ui-polish/`
**Goal:** One token-driven vanilla-CSS system across all screens with zero inline styles and no regression to existing class/role/copy contracts.
**Architecture:** `index.css` layers → shared classes → route components swap inline styles for `className`.
**Tech Stack:** React 19.3.1, TypeScript 7.0.2, Vite 8.4.0, React Router 8.5.3, Vitest 5.1.2 (node env, `renderToString`), vanilla CSS. No new deps.
**Spec:** [specification](./specification.md) · [implementation](./implementation.md) · [validation](./validation.md)

## Schedule
| Day | Focus Area | Tasks Included | Est. Time | Deliverable |
|---|---|---|---|---|
| 1 | Token + class refactor of all screens | T1, T2, T3 | 3h | Tokenized `index.css`, zero inline styles, a11y attributes, green gates |

## Global Constraints
- Axiom 5: no premature abstraction/deps; `tech-stack.md:12`: vanilla CSS only.
- Axiom 8 / §7: `npm.cmd --prefix frontend run test|lint|build` must pass; no commits.
- S1/Axiom 6: `PublicShell` stays anonymous; S4/Axiom 7: no secrets or env changes.
- Preserve all FR-4 class names, all visible strings, all routes, SSR `node` test setup; no `jsdom`/Testing Library.
- No backend, schema, Alembic, API, or migration changes; no dark mode.

## Prerequisites (owner)
- `frontend/node_modules` installed (`npm.cmd install` from `frontend/`); no backend services required.
- Existing `.env` files left untouched; no new env vars.

## Review Focus
1. `dashboard.test.ts` reads `index.css` for `.dashboard__empty` and asserts `dashboard__card` — T1 test guards the exact selector.
2. `nav.test.ts` uses `indexOf` on `app-shell__left/nav/auth` — T2 must not reorder or rename classes.
3. `hero.test.ts` asserts `hero__btn` / `hero__btn--primary` — T1/T2 preserve both.
4. Shell scrolling: `html/body overflow:hidden` + `100dvh` grid + `.dashboard-main` scroll — T3 regression test.
5. `PublicShell.test.tsx` asserts no auth chrome — T2/T3 keep the anonymous shell intact.
6. `already_checked_in` vs `checked_in` badges must remain visually distinct — T2 token mapping test.

## Day 1: Token Foundation & Screen Refactor

### T1 — Tokens, layering, and contract tests (FR-1, FR-2, FR-4, FR-11, US-1, US-6)
**Files:** Create `frontend/src/styles.test.ts`; modify `frontend/src/index.css`.
**Interfaces:**
- Consumes: existing `:root` block at `index.css:1-9`; legacy class selectors at `index.css:38-409`.
- Produces: expanded `:root` token block; layered stylesheet; `assertTokenContract()` reading `index.css`.

- [ ] Write `styles.test.ts` asserting all FR-1 token names, byte-identical original seven lines, no raw hex outside the token block, and presence of every FR-4 selector → run `npm.cmd --prefix frontend run test` → FAIL.
- [ ] Observe the exact missing-token/missing-selector failures.
- [ ] Implement FR-1 token block and FR-2 layer ordering in `index.css`; convert hardcoded hex in legacy rules to tokens; keep FR-4 selectors verbatim.
- [ ] `npm.cmd --prefix frontend run test` → PASS; `npm.cmd --prefix frontend run build` → PASS.

### T2 — Shared classes and inline-style extraction (FR-3, FR-4, FR-5, FR-10, FR-11, US-2, US-3, US-5)
**Files:** Modify `frontend/src/index.css`, `frontend/src/routes/LoginPage.tsx`, `CreateEventPage.tsx`, `EventAttendeesPage.tsx`, `CheckInPage.tsx`, `PublicEventPage.tsx`, `DashboardPage.tsx`, `PlaceholderPage.tsx`, and `frontend/src/styles.test.ts`.
**Interfaces:**
- Consumes: T1 tokens and preserved legacy classes.
- Produces: FR-3 classes; the seven route files with zero `style=` attributes; unchanged props and visible strings.

- [ ] Extend `styles.test.ts` with `renderToString` assertions that each target route emits no `style=`, retains its original classes, and renders distinct badge classes for check-in results → run test → FAIL.
- [ ] Observe which routes still emit inline styles.
- [ ] Add FR-3 classes (grouped with legacy badge selectors) and replace every inline style object, including `inputStyle`, with `className`; add FR-10 disabled styling.
- [ ] `npm.cmd --prefix frontend run test` → PASS; `npm.cmd --prefix frontend run lint` → PASS.

### T3 — Accessibility attributes, responsive layer, and full verification (FR-6, FR-7, FR-8, FR-9, FR-12, FR-13, US-2…US-6)
**Files:** Modify `frontend/src/routes/CreateEventPage.tsx`, `PublicEventPage.tsx`, `EventAttendeesPage.tsx`, `CheckInPage.tsx`, `index.css`; modify `frontend/src/routes/CreateEventPage.test.tsx`, `PublicEventPage.test.tsx`, `EventAttendeesPage.test.tsx`, `CheckInPage.test.tsx`, `frontend/src/styles.test.ts`.
**Interfaces:**
- Consumes: T2 class-driven routes.
- Produces: ten `htmlFor`/`id` pairs, scoped table headers + hidden caption, check-in `role="status"`/`aria-live`, 620px media block, full gate evidence.

- [ ] Add failing tests for the ten label associations, six `scope="col"` headers + caption, check-in `role="status"` + `aria-live="polite"`, and preserved shell layout rules → run test → FAIL.
- [ ] Observe the missing attribute failures.
- [ ] Add only the FR-6 attributes and the FR-7 media block; do not add new elements other than the caption; keep copy, routes, and env untouched (FR-8/9/13).
- [ ] `npm.cmd --prefix frontend run test` → PASS; `npm.cmd --prefix frontend run lint` → PASS; `npm.cmd --prefix frontend run build` → PASS.

## Day 1 Definition of Done
- [ ] All FR-1…FR-13 satisfied; acceptance checklist in the specification fully checked.
- [ ] No commits; working tree handed to owner on the feature branch.
- [ ] Manual QA at 1366×768 and 390×844 recorded in [validation](./validation.md) §4.
