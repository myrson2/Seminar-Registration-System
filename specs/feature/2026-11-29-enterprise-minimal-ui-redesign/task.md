# Day 1 Execution Brief: Enterprise Minimal UI Redesign

**Feature Folder:** `specs/feature/2026-11-29-enterprise-minimal-ui-redesign/`
**Assignee:** Implementation Agent
**Role:** Frontend UI Refinement Engineer
**Time Budget:** ≤ 3 hours (Day 1 of 1)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## Lead Architect's Note

This is an additive refinement, not a rewrite. The frozen contract in `frontend/src/styles.test.ts` is the primary guardrail: keep the 7 original token lines byte-identical, keep all 55 existing `REQUIRED_TOKENS` and 43 `PRESERVED_SELECTORS`, keep all color literals inside `:root`, and add no Tailwind, `jsdom`, Testing Library, or dark mode. The approved palette is 50% `#F8FAFC` neutral surface, 30% `#0F172A` structure/text, and 20% `#0369A1` deep-blue accent through 3 new `:root` tokens (`58` total custom properties), including `var(--color-accent-soft)` + `var(--color-accent)` for `.badge--skipped`. Prefix every exported non-component helper in `.tsx` route files with `// eslint-disable-next-line react-refresh/only-export-components` so ESLint completes with zero warnings. Do not change backend code, `frontend/src/api/*` wrappers, routes, visible copy (except FR-5 check-in badge humanization), or `specs/context.md`. Do not commit.

---

## Task T1 — Accent Tokens & Shell Presentation

- **Objective:** Add the three approved accent tokens and wire shell/action/focus selectors while preserving the frozen token/selector contract.
- **Architectural Invariants & Constraints:** Axiom 5, Axiom 8, S4, §6; [specification.md](specification.md) FR-1/FR-2; [plan.md](plan.md) T1; vanilla CSS from [tech-stack.md](../../tech-stack.md).
- **Files to Create/Modify:**
  - Modify: `frontend/src/index.css`
  - Test: `frontend/src/styles.test.ts`
- **Specification & Interface Requirements:**
  - Add `--color-accent: #0369A1`, `--color-accent-hover: #075985`, `--color-accent-soft: #E0F2FE` inside `:root` (58 total custom properties).
  - Keep `ORIGINAL_SEVEN_TOKENS` (7) byte-identical and all 55 existing `REQUIRED_TOKENS` present.
  - Wire `--color-accent` / `--color-accent-hover` to `.hero__btn--primary` (`:hover`), `.app-shell__link--active`, `.dashboard__card-share`, `.action-link`, and `:focus-visible` outlines.
  - Preserve 3-column top nav, no sidebar, single CTA, `AppShell`/`PublicShell` isolation, and all 43 preserved selectors.
- **Edge Cases You Must Cover:**
  - [ ] All 7 `ORIGINAL_SEVEN_TOKENS` values unchanged byte-for-byte in `:root`.
  - [ ] All 55 existing `REQUIRED_TOKENS` entries plus the 3 new accent tokens present in `:root`.
  - [ ] Zero hex literals outside `:root`.
  - [ ] No `@tailwind`, no `prefers-color-scheme`, no remote font import.
  - [ ] `hero__btn`, `dashboard__*`, and `app-shell__*` class names unchanged.
- **Step-by-Step Execution Plan:**
  ```powershell
  npm.cmd --prefix frontend run test   # Expected: FAIL (RED) on new accent token & selector assertions
  # Add accent tokens and wire shell/action/focus selectors in frontend/src/index.css
  npm.cmd --prefix frontend run test   # Expected: PASS (GREEN)
  ```

---

## Task T2 — Shared Components, Responsive & A11y CSS

- **Objective:** Add `.badge--skipped` using the soft trust accent, style disabled inputs, and refine shared component/responsive rules without breaking preserved BEM selectors.
- **Architectural Invariants & Constraints:** Axiom 5, Axiom 8, S4; FR-3/FR-4/FR-9; [plan.md](plan.md) T2; existing media-query and zero-inline-style contract.
- **Files to Create/Modify:**
  - Modify: `frontend/src/index.css`
  - Test: `frontend/src/styles.test.ts`, `frontend/src/components/hero.test.ts`, `frontend/src/components/nav.test.ts`, `frontend/src/routes/dashboard.test.ts`
- **Specification & Interface Requirements:**
  - Add `.badge--skipped { background-color: var(--color-accent-soft); color: var(--color-accent); }`.
  - Add `.field__input:focus-visible` (`border-color: var(--color-accent)`) and disabled input rules (`.field__input:disabled, input:disabled, textarea:disabled, select:disabled`).
  - Keep `@media (max-width: 800px), (max-height: 700px)` and `@media (max-width: 620px)`.
  - Preserve all 43 `PRESERVED_SELECTORS` and zero inline styles across SSR-rendered route tests.
- **Edge Cases You Must Cover:**
  - [ ] `.badge--skipped` uses `--color-accent-soft` and `--color-accent` (visually distinct from neutral `pending`/`closed`).
  - [ ] 620px forms collapse to one column; `.data-table__wrap` scrolls horizontally.
  - [ ] Focus ring uses `--focus-ring-width`, `--focus-ring-offset`, and `--color-accent`.
  - [ ] Disabled buttons and inputs use tokenized opacity/background/cursor styling without new visible strings.
  - [ ] 1366×768 and 390×844 layouts keep content readable and unclipped.
- **Step-by-Step Execution Plan:**
  ```powershell
  npm.cmd --prefix frontend run test   # Expected: FAIL (RED) on .badge--skipped and disabled-input assertions
  # Refine shared classes, .badge--skipped, disabled inputs, and responsive rules in frontend/src/index.css
  npm.cmd --prefix frontend run test   # Expected: PASS (GREEN)
  ```

---

## Task T3 — Check-in & Public Registration Flow Fixes

- **Objective:** Fix stale check-in results, humanize check-in badge text, and lock all four public registration inputs when closed/full while preserving exported seams and read-only API contracts.
- **Architectural Invariants & Constraints:** Axiom 4, Axiom 6, S1, S6, S7, S8, §5; FR-5/FR-6/FR-9; [plan.md](plan.md) T3.
- **Files to Create/Modify:**
  - Modify: `frontend/src/routes/CheckInPage.tsx`, `frontend/src/routes/PublicEventPage.tsx`
  - Test: `frontend/src/routes/CheckInPage.test.tsx`, `frontend/src/routes/PublicEventPage.test.tsx`
- **Specification & Interface Requirements:**
  - Prefix exported helpers with `// eslint-disable-next-line react-refresh/only-export-components`.
  - `humanizeCheckInResult('already_checked_in')` → `'Already checked in'`; `'checked_in'` → `'Checked in'`; rendered inside the check-in `.badge`.
  - Preserve `handleCheckInAction(options: HandleCheckInActionOptions): Promise<void>` signature and call `setResultState(null)` as its first statement (before `setErrorState(null)`, `!token`, and `!trimmed`).
  - Add optional `initialError?: string | null` on `CheckInPageProps`, `id="checkin-error"` on the error alert, `aria-describedby={checkInError ? 'checkin-error' : undefined}` on `#qr-token-input`, and `aria-busy={submitting || undefined}` on the submit button.
  - `isRegistrationLocked(status, registeredCount, capacity)` → `true` when `status !== 'open' || registeredCount >= capacity`; disables all 4 `<input>` elements as well as the submit `<button>`.
  - `ticketDeliveryLabel(emailStatus)` maps `pending|sent|failed|skipped` to `'Ticket email pending' | 'Ticket email sent' | 'Ticket email failed' | 'Ticket email delivery skipped'`, applied as `aria-label` on the receipt `<section role="status">`.
  - Add `id="public-registration-error"` on the public error alert and `aria-describedby={error ? 'public-registration-error' : undefined}` on all 4 inputs.
- **Edge Cases You Must Cover:**
  - [ ] `handleCheckInAction` calls `setResultState(null)` on missing auth token, blank QR token, API error, and in-flight/valid submission.
  - [ ] `CheckInPage.test.tsx:118` updated from `'already_checked_in'` to `'Already checked in'`; `badge--checked-in`, `badge--already-checked-in`, `role="status"`, and `aria-live="polite"` preserved.
  - [ ] `autoFocus` removed from `#qr-token-input`.
  - [ ] Closed (`status = 'closed'`) and full (`registered_count >= capacity`) events render `disabled` on all 4 `<input>` elements and the submit `<button>`.
  - [ ] Receipt visible copy unchanged; `ticketDeliveryLabel` exposed via `aria-label` only.
  - [ ] Conditional `aria-describedby` present when `error` / `checkInError` is rendered and absent when `null`.
  - [ ] Zero `qr_token` in DOM, state, or test-visible output.
- **Step-by-Step Execution Plan:**
  ```powershell
  npm.cmd --prefix frontend run test   # Expected: FAIL (RED) on stale-result, humanized badge, 4-input lock, and error-linkage tests
  # Implement helpers, seam ordering, and a11y attributes in CheckInPage.tsx & PublicEventPage.tsx
  npm.cmd --prefix frontend run test   # Expected: PASS (GREEN)
  ```

---

## Task T4 — Dashboard, Roster, CreateEvent & Login Pending/A11y

- **Objective:** Add row-isolated pending feedback (`disabled` + `aria-busy="true"`) to organizer actions and complete conditional `aria-describedby` / `aria-busy` linkages on `CreateEventPage` and `LoginPage`.
- **Architectural Invariants & Constraints:** Axiom 2, Axiom 6, S2, S5, S10, D9, §5; FR-7/FR-8/FR-9; [plan.md](plan.md) T4.
- **Files to Create/Modify:**
  - Modify: `frontend/src/routes/DashboardPage.tsx`, `frontend/src/routes/EventAttendeesPage.tsx`, `frontend/src/routes/CreateEventPage.tsx`, `frontend/src/routes/LoginPage.tsx`
  - Test: `frontend/src/routes/dashboard.test.ts`, `frontend/src/routes/EventAttendeesPage.test.tsx`, `frontend/src/routes/CreateEventPage.test.tsx`, `frontend/src/styles.test.ts`
- **Specification & Interface Requirements:**
  - Prefix exported helpers with `// eslint-disable-next-line react-refresh/only-export-components`.
  - `isStatusTogglePending(1, 1)` → `true`; `isStatusTogglePending(2, 1)` → `false`; `DashboardPageProps.initialPendingEventId?: number | null`; `toggleEventStatusAction` optional `setPendingEventId?: (id: number | null) => void` in `try/finally`.
  - `isResendPending(7, 7)` → `true`; `isResendPending(8, 7)` → `false`; `EventAttendeesPageProps.initialPendingAttendeeId?: number | null`; `HandleResendOptions.setPendingAttendeeId?: (id: number | null) => void` in `try/finally`.
  - `humanizeEmailStatus('skipped')` → `'Ticket email delivery skipped'`; applied via `aria-label` and `title` on `<span className={`badge badge--${attendee.email_status}`}>` without changing visible `{attendee.email_status}` text.
  - `.dashboard__card-share` gains `title={`Open public registration page (/e/${event.slug})`}` with unchanged visible text and `href`.
  - `CreateEventPage` adds `{ initialError?: string | null }`, `id="create-event-error"`, conditional `aria-describedby` on all 6 fields, and `aria-busy={submitting || undefined}` on submit.
  - `LoginPage` adds `{ initialError?: string | null; initialSubmitting?: boolean }`, `id="login-error"`, and conditional `aria-describedby` + `aria-busy` on the Google sign-in button.
- **Edge Cases You Must Cover:**
  - [ ] Rendering two events with `initialPendingEventId={1}` disables and sets `aria-busy="true"` on event `1`'s toggle only (event `2` stays enabled without `aria-busy`).
  - [ ] Rendering two attendees with `initialPendingAttendeeId={101}` disables and sets `aria-busy="true"` on attendee `101`'s Resend button only, and `handleResendTicketAction` resets `null` even on rejection.
  - [ ] `email_status = "skipped"` renders `.badge--skipped` plus `aria-label="Ticket email delivery skipped"` while keeping visible text `skipped`.
  - [ ] Preserved WS9 10 `htmlFor`/`id` pairs, 6 `scope="col"` headers, and `.visually-hidden` caption remain green alongside new conditional `aria-describedby` assertions on `CreateEventPage` and `LoginPage`.
  - [ ] Zero inline styles across all routes including `CreateEventPage` and `LoginPage` error states.
- **Step-by-Step Execution Plan:**
  ```powershell
  npm.cmd --prefix frontend run test   # Expected: FAIL (RED) on pending row-isolation and error-linkage tests
  # Add pure helpers, optional SSR props, try/finally callbacks, and a11y attributes
  npm.cmd --prefix frontend run test   # Expected: PASS (GREEN)
  ```

---

## Task T5 — Final Verification Gate

- **Objective:** Prove the complete feature passes tests, zero-warning lint, production build, and secret scanning with no out-of-scope edits.
- **Architectural Invariants & Constraints:** Axiom 8, S4, §7; FR-10; [plan.md](plan.md) T5.
- **Files to Create/Modify:**
  - None; verify files from T1–T4 only.
- **Specification & Interface Requirements:**
  - All commands run from the repository root.
  - No backend, schema, migration, `frontend/src/api/*`, env, dependency, route, or `specs/context.md` changes.
- **Edge Cases You Must Cover:**
  - [ ] `lint` and `eslint --max-warnings 0` report zero errors and zero warnings.
  - [ ] `build` emits no TypeScript or Vite errors.
  - [ ] Secret scan exits `0`.
  - [ ] `git status --short` contains only intended frontend changes and no commit is created.
- **Step-by-Step Execution Plan:**
  ```powershell
  npm.cmd --prefix frontend run test
  npm.cmd --prefix frontend run lint
  frontend\node_modules\.bin\eslint.cmd frontend --max-warnings 0
  npm.cmd --prefix frontend run build
  powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1
  git status --short
  ```

---

## Day 1 Definition of Done

- [ ] T1–T5 completed with RED → GREEN discipline.
- [ ] Accent palette added (55 existing + 3 accent = 58 `:root` tokens) without violating the frozen style contract.
- [ ] All five flow fixes verified by SSR and seam tests.
- [ ] `test`, `lint`, `eslint --max-warnings 0`, `build`, and secret scan all exit `0`.
- [ ] No backend/schema/API-wrapper/auth/env/dependency changes.
- [ ] No visible-copy drift except `Checked in` / `Already checked in` check-in badges.
- [ ] No git commit created; `specs/context.md` unchanged.
