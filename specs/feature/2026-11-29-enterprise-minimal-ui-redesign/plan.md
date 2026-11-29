# Enterprise Minimal UI Redesign — Implementation Plan (1 Day, ≤ 3h Cap)

> **For agentic workers:** Follow strict TDD (`write failing test → observe failure → implement → verify pass`) using `npm.cmd --prefix frontend run test` from the repository root. All component tests run in Node via `ReactDOMServer.renderToString` + exported seam functions (no `jsdom` or Testing Library). Prefix exported non-component helpers in `.tsx` route files with `// eslint-disable-next-line react-refresh/only-export-components` so ESLint finishes with zero warnings. Never commit changes to git.

**Feature folder:** `specs/feature/2026-11-29-enterprise-minimal-ui-redesign/`
**Milestone:** M1 — Workstream WS10 (UI Refinement)
**Goal:** Refine the existing minimal UI into a professional 50/30/20 enterprise presentation while preserving the frozen style contract, visible copy, routes, auth boundaries, and backend semantics.
**Architecture:** Additive vanilla-CSS refinement in `frontend/src/index.css`, six pure UI helpers + optional SSR test-seam props in route files, and accessibility/pending-state fixes across six route surfaces. No backend, schema, API wrapper, auth, or dependency changes.
**Tech Stack:** React 19.3.x, React Router 8.5.3, TypeScript 7.0.2, Vite 8.4.x, Vitest 5.1.2, ESLint 10.15.0, vanilla CSS, Firebase JS SDK 13.4.0 (`frontend/package.json` runtime truth).
**Spec:** [specification.md](specification.md); consumes the token/selector contract from [Frontend UI Polish](../2026-11-28-frontend-ui-polish/) (`WS9`) and `frontend/src/styles.test.ts`.
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Schedule Overview

| Day | Focus Area | Tasks Included | Est. Time | Deliverable |
|---|---|---|---:|---|
| Day 1 | Enterprise-minimal visual & flow refinement | T1 (tokens/shell), T2 (components/responsive CSS), T3 (check-in/public flows), T4 (dashboard/roster/form/login a11y), T5 (final gate) | 3h | Green frontend gates (0 lint warnings) and no implementation commits |

## 2. Global Constraints

- **Governing Rules:** Axioms 1–8; S1–S12; D7, D9, D10; constitution §5, §6, §7, §8.
- **Command Runner:** Use `npm.cmd --prefix frontend run test|lint|build`, `frontend\node_modules\.bin\eslint.cmd frontend --max-warnings 0`, and `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` from the repository root.
- **Layer Boundaries:** `frontend/src/api/events.ts` and `frontend/src/api/public.ts` are **READ ONLY** (typed fetch/error mapping only); frontend auth remains Firebase setup and protected-route logic only; no business rules move into CSS or API clients. Backend routers/services/repositories/models/schemas are unchanged.
- **Ownership Filtering:** `get_current_organizer`, `get_owned_event`, and owner-scoped event/attendee queries are unchanged. UI pending state must not bypass or replace server-side checks.
- **Style Contract:** Original seven token lines byte-identical; all 55 existing `REQUIRED_TOKENS` and 43 `PRESERVED_SELECTORS` untouched; 3 new accent tokens added in `:root` (58 total custom properties); no hex literals outside `:root`; no inline styles; no `@tailwind`; no `prefers-color-scheme`.
- **Copy & Route Contract:** Visible strings, `index.html` title/meta tags, and `ROUTES` constants unchanged, except replacing raw check-in badge enums (`checked_in` / `already_checked_in`) with `humanizeCheckInResult` output (`Checked in` / `Already checked in`) per FR-5.
- **Commit Policy:** Do **not** run `git commit`. Leave changes uncommitted on `Milestone1Branch` for owner review.

## 3. Prerequisites

- WS8 complete: [WS8 Quality Verification](../2026-11-28-ws8-quality-verification/).
- WS9 complete: [Frontend UI Polish](../2026-11-28-frontend-ui-polish/).
- `frontend/node_modules` installed and `npm.cmd` available per [tech-stack.md](../../tech-stack.md).
- Existing frontend suites green: `npm.cmd --prefix frontend run test`.
- User decisions locked: 50/30/20 `#F8FAFC` / `#0F172A` / `#0369A1` palette, `--color-accent-soft` + `--color-accent` for `.badge--skipped`, preserved token/selector contract, refined top nav, all five flow fixes, `package.json` runtime truth.

## 4. Review Focus (High-Risk Seams)

1. **Frozen token/selector regression:** Covered by `frontend/src/styles.test.ts`; T1/T2 must preserve all 7 original token values, all 55 existing `REQUIRED_TOKENS`, and all 43 `PRESERVED_SELECTORS`.
2. **Exported `handleCheckInAction` seam & badge text assertion:** Covered by T3 tests in `frontend/src/routes/CheckInPage.test.tsx`; `handleCheckInAction(options)` must retain its `HandleCheckInActionOptions` signature, invoke `setResultState(null)` as its first statement (even on missing auth or blank input), and update line 118 of `CheckInPage.test.tsx` from `'already_checked_in'` to `'Already checked in'`.
3. **Closed/full public event input lock:** Covered by T3 tests in `frontend/src/routes/PublicEventPage.test.tsx`; `isRegistrationLocked` must disable all four `<input>` elements in addition to the already-disabled submit `<button>`, without QR disclosure or visible receipt copy changes.
4. **Pending-state row isolation under `renderToString`:** Covered by T4 tests; `DashboardPage` (`initialPendingEventId`) and `EventAttendeesPage` (`initialPendingAttendeeId`) plus `toggleEventStatusAction` / `handleResendTicketAction` `try/finally` callbacks must disable and mark `aria-busy="true"` on only the matching numeric ID.
5. **ESLint `react-refresh/only-export-components` zero-warning gate:** Covered by T5 `--max-warnings 0` check; every exported helper in `.tsx` route files must carry `// eslint-disable-next-line react-refresh/only-export-components`.
6. **Responsive clipping:** Covered by T2 CSS checks and manual QA at 1366×768 and 390×844; table wrapping and one-column forms must preserve existing 800px/700px and 620px media-query strings.

---

## 5. Task Breakdown (Day 1)

### Task T1 — Accent Tokens & Shell Presentation (`45 min`)
- **Files:**
  - Modify: `frontend/src/index.css`
  - Test: `frontend/src/styles.test.ts`
- **Interfaces:**
  - Consumes: `ORIGINAL_SEVEN_TOKENS` (7), `REQUIRED_TOKENS` (55), and `PRESERVED_SELECTORS` (43) from `frontend/src/styles.test.ts`; `AppShell`, `HeroOverride`, and `PublicShell` class names.
  - Produces: `--color-accent: #0369A1`, `--color-accent-hover: #075985`, `--color-accent-soft: #E0F2FE` inside `:root` (58 total custom properties); accent wiring on `.hero__btn--primary`, `.app-shell__link--active`, `.dashboard__card-share`, `.action-link`, and `:focus-visible`; refined shell/typography rules with unchanged selectors and visible copy.
- **Steps:**
  - [ ] Extend `frontend/src/styles.test.ts` with assertions that `--color-accent: #0369A1`, `--color-accent-hover: #075985`, and `--color-accent-soft: #E0F2FE` exist inside `:root`, the 7 original tokens remain byte-identical, all 55 existing required tokens remain, `:focus-visible` and `.hero__btn--primary` consume `var(--color-accent)`, and no hex literals appear after `:root`.
  - [ ] Run `npm.cmd --prefix frontend run test` → observe **FAIL** (RED) for the missing accent assertions.
  - [ ] Add the three accent tokens inside `:root` in `frontend/src/index.css`; wire accent selectors and refine shell/typography using tokens only; keep 3-column top nav, no sidebar, single CTA, and public shell isolation.
  - [ ] Run `npm.cmd --prefix frontend run test` → observe **PASS** (GREEN).

### Task T2 — Shared Components, Responsive & A11y CSS (`45 min`)
- **Files:**
  - Modify: `frontend/src/index.css`
  - Test: `frontend/src/styles.test.ts`, `frontend/src/components/hero.test.ts`, `frontend/src/components/nav.test.ts`, `frontend/src/routes/dashboard.test.ts`
- **Interfaces:**
  - Consumes: 43 `PRESERVED_SELECTORS` in `frontend/src/styles.test.ts`; existing `@media (max-width: 800px), (max-height: 700px)` and `@media (max-width: 620px)` blocks; shared classes from FR-3.
  - Produces: `.badge--skipped` (`background-color: var(--color-accent-soft); color: var(--color-accent)`), `.field__input:focus-visible` (`border-color: var(--color-accent)`), `.field__input:disabled` / `input:disabled` / `textarea:disabled` tokenized disabled states, one-column mobile forms, horizontally scrollable table wrapper, and preserved hero/nav/dashboard selectors.
- **Steps:**
  - [ ] Extend `frontend/src/styles.test.ts` with assertions for `.badge--skipped` using `--color-accent-soft` and `--color-accent`, disabled input rules, both required media-query strings, no `@tailwind`, no `prefers-color-scheme`, and all 43 preserved selectors.
  - [ ] Run `npm.cmd --prefix frontend run test` → observe **FAIL** (RED) for missing `.badge--skipped` and disabled-input rules.
  - [ ] Refine shared classes within `frontend/src/index.css`; add `.badge--skipped` and disabled input rules; refine 620px/800px rules without breaking `hero.test.ts` or `nav.test.ts`.
  - [ ] Run `npm.cmd --prefix frontend run test` → observe **PASS** (GREEN); manually inspect 1366×768 and 390×844 layouts.

### Task T3 — Check-in & Public Registration Flow Fixes (`45 min`)
- **Files:**
  - Modify: `frontend/src/routes/CheckInPage.tsx`, `frontend/src/routes/PublicEventPage.tsx`
  - Test: `frontend/src/routes/CheckInPage.test.tsx`, `frontend/src/routes/PublicEventPage.test.tsx`
- **Interfaces:**
  - Consumes: read-only `CheckInResult` and `EventDetail` from `frontend/src/api/events.ts`; read-only `PublicEventDetail`, `CreateRegistrationInput`, and `RegistrationReceiptItem` from `frontend/src/api/public.ts`; existing `HandleCheckInActionOptions` seam.
  - Produces:
    - `humanizeCheckInResult(result: string): string`
    - `handleCheckInAction(options: HandleCheckInActionOptions): Promise<void>` calling `setResultState(null)` as its first statement
    - `isRegistrationLocked(status: 'open' | 'closed', registeredCount: number, capacity: number): boolean`
    - `ticketDeliveryLabel(emailStatus: string): string`
    - Error linkage (`id="checkin-error"` / `id="public-registration-error"` + conditional `aria-describedby`) and `aria-busy` on submit buttons.
- **Steps:**
  - [ ] Update `frontend/src/routes/CheckInPage.test.tsx`: assert `humanizeCheckInResult` output (`Checked in` / `Already checked in`, updating line 118 from `'already_checked_in'` to `'Already checked in'`), assert `handleCheckInAction` calls `setResultState(null)` before validation/network resolution (including blank input, null token, and API failure), assert no `autofocus` in SSR HTML, and assert `id="checkin-error"` + `aria-describedby="checkin-error"` when `checkInError` renders.
  - [ ] Update `frontend/src/routes/PublicEventPage.test.tsx`: assert `isRegistrationLocked` truth table, assert all 4 `<input>` elements and submit `<button>` render `disabled` when closed or full, assert `ticketDeliveryLabel` appears as `aria-label` on the receipt `<section role="status">` without altering visible receipt copy, and assert `id="public-registration-error"` + `aria-describedby="public-registration-error"` on all 4 inputs when `error` is non-null.
  - [ ] Run `npm.cmd --prefix frontend run test` → observe **FAIL** (RED).
  - [ ] Implement pure helpers (with `// eslint-disable-next-line react-refresh/only-export-components`) and wire them into `CheckInPage.tsx` (adding optional `initialError?: string | null` if needed for SSR error-link tests) and `PublicEventPage.tsx`; remove `autoFocus`; preserve `role="status"`, `aria-live="polite"`, `role="alert"`, and zero QR disclosure.
  - [ ] Run `npm.cmd --prefix frontend run test` → observe **PASS** (GREEN).

### Task T4 — Dashboard, Roster, CreateEvent & Login Pending/A11y (`35 min`)
- **Files:**
  - Modify: `frontend/src/routes/DashboardPage.tsx`, `frontend/src/routes/EventAttendeesPage.tsx`, `frontend/src/routes/CreateEventPage.tsx`, `frontend/src/routes/LoginPage.tsx`
  - Test: `frontend/src/routes/dashboard.test.ts`, `frontend/src/routes/EventAttendeesPage.test.tsx`, `frontend/src/routes/CreateEventPage.test.tsx`, `frontend/src/styles.test.ts`
- **Interfaces:**
  - Consumes: `OrganizerEvent` (`DashboardPage.tsx`), read-only `EventDetail`, `AttendeeItem`, and `ResendResponse` (`frontend/src/api/events.ts`), `AuthContext`, and existing WS9 `htmlFor`/`id` and `scope="col"` / caption markup.
  - Produces:
    - `isStatusTogglePending(pendingEventId: number | null, eventId: number): boolean`
    - `DashboardPageProps.initialPendingEventId?: number | null` and optional `setPendingEventId?: (id: number | null) => void` on `toggleEventStatusAction`
    - `isResendPending(pendingAttendeeId: number | null, attendeeId: number): boolean`
    - `humanizeEmailStatus(status: string): string`
    - `EventAttendeesPageProps.initialPendingAttendeeId?: number | null` and optional `setPendingAttendeeId?: (id: number | null) => void` on `HandleResendOptions`
    - `CreateEventPageProps.initialError?: string | null` (`id="create-event-error"` + conditional `aria-describedby`)
    - `LoginPageProps.initialError?: string | null` & `initialSubmitting?: boolean` (`id="login-error"` + conditional `aria-describedby` + `aria-busy`).
- **Steps:**
  - [ ] Extend `frontend/src/routes/dashboard.test.ts` and `frontend/src/routes/EventAttendeesPage.test.tsx` proving `isStatusTogglePending` / `isResendPending` helpers, `try/finally` pending callbacks on `toggleEventStatusAction` / `handleResendTicketAction`, SSR row isolation (`initialPendingEventId` / `initialPendingAttendeeId` disables and sets `aria-busy="true"` on only the matching row), share-link `title`, `.badge--skipped` class rendering, and `humanizeEmailStatus` on `aria-label`/`title` without visible copy changes.
  - [ ] Extend `frontend/src/routes/CreateEventPage.test.tsx` and `frontend/src/styles.test.ts` with SSR assertions for `id="create-event-error"` / `aria-describedby="create-event-error"` on `CreateEventPage` (`initialError`) and `id="login-error"` / `aria-describedby="login-error"` / `aria-busy="true"` on `LoginPage` (`initialError`, `initialSubmitting`), plus zero inline styles.
  - [ ] Run `npm.cmd --prefix frontend run test` → observe **FAIL** (RED).
  - [ ] Implement pure helpers (with `// eslint-disable-next-line react-refresh/only-export-components`), pending callbacks, optional SSR props, and accessibility attributes across the four route files.
  - [ ] Run `npm.cmd --prefix frontend run test` → observe **PASS** (GREEN).

### Task T5 — Final Verification Gate (`10 min`)
- **Files:**
  - Verify: all files modified in T1–T4
  - Untouched: `specs/context.md`, `frontend/src/api/*`, backend source, lockfiles, and `.env`
- **Interfaces:**
  - Consumes: all FR-1…FR-10 implementations and existing governance gates.
  - Produces: green `test`, zero-warning `lint`, `build`, and secret scan evidence; no commits.
- **Steps:**
  - [ ] Run `npm.cmd --prefix frontend run test` → expected **PASS**.
  - [ ] Run `npm.cmd --prefix frontend run lint` → expected **PASS**.
  - [ ] Run `frontend\node_modules\.bin\eslint.cmd frontend --max-warnings 0` → expected **PASS** (proves zero warnings).
  - [ ] Run `npm.cmd --prefix frontend run build` → expected **PASS** with clean `tsc -b && vite build`.
  - [ ] Run `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` → expected **PASS**.
  - [ ] Confirm `git status --short` shows only intended frontend files and no commit was created.

## 6. Day 1 Definition of Done

- [ ] All five tasks T1–T5 completed via RED → GREEN discipline.
- [ ] `npm.cmd --prefix frontend run test`, `lint`, `eslint --max-warnings 0`, `build`, and `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` all exit `0`.
- [ ] Frozen style contract preserved (7 original tokens byte-identical, 55 existing required tokens + 3 accent tokens = 58 `:root` custom properties, 43 preserved selectors); accent palette is additive only.
- [ ] Five flow fixes verified: check-in stale clear + humanized badge, public 4-input + submit lock + receipt `aria-label`, dashboard row-isolated pending state, roster row-isolated pending state + `.badge--skipped` + non-visible status label, and form/login/table `aria-describedby` + `aria-busy` a11y.
- [ ] No backend/schema/API-wrapper/auth/env/dependency changes; no visible-copy drift except FR-5 check-in badge text (`Checked in` / `Already checked in`).
- [ ] No git commit created; `specs/context.md` unchanged.
