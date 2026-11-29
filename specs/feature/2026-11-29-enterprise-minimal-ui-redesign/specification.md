# Enterprise Minimal UI Redesign — Specification

**Feature folder:** `specs/feature/2026-11-29-enterprise-minimal-ui-redesign/`
**Milestone:** M1 — Workstream WS10 (UI Refinement)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)
**Status:** Approved — ready for implementation
**Estimated effort:** 1 day × 3h
**Dependencies:** [WS8 Quality Verification](../2026-11-28-ws8-quality-verification/) complete · [Frontend UI Polish](../2026-11-28-frontend-ui-polish/) (`WS9`) complete

## 1. Context & Motivation

[specs/mission.md](../../mission.md) defines a small-seminar organizer workflow: sign in, create an event, share a public registration link, issue QR tickets, and check attendees in at the door. [specs/roadmap.md](../../roadmap.md) closes M1 core delivery after WS8, [specs/context.md](../../context.md) records the verified organizer → attendee → QR/email → check-in lifecycle, and [Frontend UI Polish](../2026-11-28-frontend-ui-polish/) (`WS9`) extracted inline styles into tokenized vanilla CSS.

The application is functional and tokenized, but several presentation and interaction seams still need refinement. `frontend/src/index.css` already carries the 55 semantic/scale tokens from [Frontend UI Polish](../2026-11-28-frontend-ui-polish/) and `frontend/src/styles.test.ts` freezes that contract (`ORIGINAL_SEVEN_TOKENS`, `REQUIRED_TOKENS`, and `PRESERVED_SELECTORS`), yet route-level states still expose rough edges: stale check-in results remain visible when a new scan begins and raw snake_case enum values appear inside check-in badges, closed/full public events disable the submit button while leaving the four text inputs editable, organizer status toggles and ticket resends give no pending feedback, `index.css` lacks a `.badge--skipped` rule for `email_status = "skipped"`, and error banners lack programmatic `aria-describedby` associations with form controls.

This feature refines the existing minimal UI into an enterprise-professional presentation using a user-centered 50/30/20 palette ratio:

| Role | Color | Share | Application |
|---|---|---:|---|
| Neutral surface / breathing room | `#F8FAFC` | 50% | page background, elevated panels, generous spacing |
| Primary text / structure | `#0F172A` | 30% | typography, borders, top navigation, stable information hierarchy |
| Trust accent | `#0369A1` | 20% | primary actions, focus rings, active nav/links, `.badge--skipped` |

The original seven tokens remain byte-identical in `:root` to preserve the frozen UI contract. The deep-blue accent is added only through three new `:root` tokens and wired to interactive selectors with restraint. No backend, schema, auth, route, or read-only API wrapper changes are permitted.

## 2. Approaches Considered & Decision

| Approach | Summary | Verdict |
|---|---|---|
| **A. Additive token refinement in one `index.css`** | Keep the frozen vanilla-CSS contract; add three accent tokens, refine shared classes, add small pure UI helpers + optional SSR test-seam props, and fix the five rough flow states. | **SELECTED** — respects `tech-stack.md`, Axiom 5, the frozen token/SSR tests, and the 1-day cap. |
| B. Tailwind v4 + shadcn/ui + Radix | Adopt utility-first styling and accessible component primitives. | Rejected — conflicts with [tech-stack.md](../../tech-stack.md) vanilla CSS decision and requires a constitution amendment. |
| C. CSS Modules per route | Scope styles by component. | Rejected — breaks preserved BEM class assertions in `hero.test.ts`, `nav.test.ts`, `dashboard.test.ts`, and `styles.test.ts`. |
| D. Full visual rewrite with new fonts/images/components | Replace layout and component structure wholesale. | Rejected — exceeds scope, risks copy/route regressions, and violates the frozen selector contract. |
| E. Dark mode / theme switcher now | Add `prefers-color-scheme` overrides. | Rejected — forbidden by the current UI contract; tokens are deliberately prepared for a later theme. |
| F. Backend-driven UI state redesign | Add endpoints/fields to express pending and delivered state. | Rejected — no API, schema, or migration changes are needed for this refinement. |

**Command runner decision (SELECTED):** Use `npm.cmd --prefix frontend run test|lint|build` from the repository root, `frontend\node_modules\.bin\eslint.cmd frontend --max-warnings 0` to enforce zero lint warnings, and `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` from the repository root. Do not use bare `npm` per [tech-stack.md](../../tech-stack.md).

**Color decision (SELECTED):** The original seven semantic tokens remain byte-identical in `:root`. New tokens `--color-accent: #0369A1`, `--color-accent-hover: #075985`, and `--color-accent-soft: #E0F2FE` carry the 20% deep-blue accent layer across primary buttons, active nav/action links, `:focus-visible` outlines, input focus borders, and `.badge--skipped` (`background-color: var(--color-accent-soft); color: var(--color-accent)`). All color literals outside `:root` remain forbidden.

**Copy decision (SELECTED):** Visible strings, route names, `index.html` title/meta tags, `ROUTES` constants, and shell labels remain frozen, with the sole intentional exception of replacing raw snake_case check-in badge text (`checked_in` / `already_checked_in`) with `humanizeCheckInResult` output (`Checked in` / `Already checked in`) in FR-5. Receipt and roster email-delivery meaning is exposed only through non-visible semantics (`aria-label`/`title`); visible receipt copy changes are deferred.

## 3. Goals, Non-goals, Anti-goals

**Goals:**
- Implement FR-1…FR-10 and US-1…US-7.
- Deliver a restrained enterprise-minimal visual system with the selected 50/30/20 ratio.
- Keep the top navigation shell, no sidebar, single-CTA hero, and anonymous public shell isolation intact.
- Fix stale check-in results and raw badge enums, closed/full public input locking, organizer pending states, roster `.badge--skipped` styling, and form/login error `aria-describedby` gaps.
- Keep `test`, `lint` (0 errors, 0 warnings), `build`, and secret scan green using deterministic `renderToString` and seam tests.

**Non-goals:**
- No backend endpoints, schemas, migrations, Alembic revisions, auth flow changes, or environment variables.
- No edits to `frontend/src/api/events.ts` or `frontend/src/api/public.ts`.
- No new npm packages (`jsdom`, `@testing-library/react`, UI libraries), remote fonts, remote images, dark mode, or camera scanning.
- No visible copy changes (other than FR-5 check-in badge humanization), route additions, or `ROUTES` changes.
- No `specs/context.md` update during Day 1 tasks; post-implementation context recording belongs to Phase 4 only when requested.
- No git commits; the owner commits on `Milestone1Branch`.

**Anti-goals:**
- Weakening existing token/selector guardrails in `frontend/src/styles.test.ts` to hide regressions.
- Breaking the exported `handleCheckInAction(options)` seam in `frontend/src/routes/CheckInPage.tsx`.
- Adding inline styles, hex literals outside `:root`, Tailwind directives, or `prefers-color-scheme`.
- Adding organizer auth chrome to `PublicShell` or exposing QR tokens in UI/DOM.
- Making email delivery status wording visibly replace receipt or roster badge text when the approved scope is non-visible semantics only.

## 4. User Stories

- **US-1** GIVEN an organizer viewing `/events`, WHEN the refined shell and dashboard render, THEN the interface uses the approved neutral/structure/accent hierarchy with a professional top navigation and no sidebar, while all preserved class names and visible copy remain unchanged.
- **US-2** GIVEN a developer changing the visual accent, WHEN only `--color-accent`, `--color-accent-hover`, and `--color-accent-soft` are updated in `:root`, THEN primary CTA buttons, active/action links, `.badge--skipped`, hover states, and focus rings update consistently without TSX changes.
- **US-3** GIVEN an attendee on `/e/{slug}` for a closed or full event, WHEN the page loads, THEN all four form inputs as well as the submit button are disabled, and after a successful open registration the receipt's delivery state is conveyed semantically via `aria-label` without changing visible receipt copy or exposing QR data.
- **US-4** GIVEN an organizer on `/events/:eventId/check-in`, WHEN a previous result is visible and a new scan is submitted, THEN the old result is cleared before auth/blank validation or API work begins, and valid outcomes are announced with `role="status"`, `aria-live="polite"`, and humanized badge text (`Checked in` / `Already checked in`).
- **US-5** GIVEN an organizer toggling event status or resending a ticket, WHEN the request is in flight, THEN only the affected row's control is disabled with `aria-busy="true"` so duplicate clicks are blocked without freezing unrelated rows.
- **US-6** GIVEN a keyboard or screen-reader user on any refined form, login card, or table, WHEN they move through the interface or trigger an error, THEN labels, `aria-describedby` error alerts, scoped headers, focus rings, and status announcements are programmatically associated.
- **US-7** GIVEN a 390×844 viewport, WHEN any organizer or public route renders, THEN forms collapse to one column, tables scroll horizontally, cards retain readable padding, and no content is clipped.

## 5. Functional Requirements

- **FR-1 Accent tokens & palette ratio.** In `frontend/src/index.css`, keep the original seven token values byte-identical: `--color-bg: #f8fafc`, `--color-surface: #ffffff`, `--color-text: #0f172a`, `--color-muted: #64748b`, `--color-primary: #2563eb`, `--color-primary-hover: #1d4ed8`, `--color-border: #e2e8f0`. Keep all 55 existing `REQUIRED_TOKENS` from `frontend/src/styles.test.ts`. Add only these three accent tokens inside `:root` (bringing `:root` to 58 custom properties): `--color-accent: #0369A1`, `--color-accent-hover: #075985`, `--color-accent-soft: #E0F2FE`. Wire `--color-accent` / `--color-accent-hover` / `--color-accent-soft` to `.hero__btn--primary` (and `:hover`), `.app-shell__link--active`, `.dashboard__card-share`, `.action-link`, `.field__input:focus-visible`, all `:focus-visible` outlines, and `.badge--skipped` so neutral surfaces (`#F8FAFC` / `#FFFFFF`) dominate, structure remains `#0F172A`, and the 20% trust-accent layer handles interactive/status emphasis. No hex literals may appear outside `:root`.

- **FR-2 Shell & typography refinement.** Preserve all 43 `PRESERVED_SELECTORS` in `frontend/src/styles.test.ts` (including `page-shell`, `site-header`, `site-header__container`, `site-header__logo`, `site-header__email`, `app-shell__left`, `app-shell__nav`, `app-shell__link`, `app-shell__link--active`, `app-shell__auth`, `app-shell__signin`, `app-shell__signout`, `landing-main`, `dashboard-main`, `site-footer`, and `site-footer__text`). Keep the 3-column header grid (`grid-template-columns: 1fr auto 1fr`), no sidebar, `Seminar Hub` logo, `Home`/`Events` links, and sign-in/sign-out chrome. Use the existing system font stack; add no remote fonts. Keep `html, body { overflow: hidden }`, `#root`/`.page-shell` at `100dvh`, `.landing-main` overflow hidden, and `.dashboard-main` overflow-y auto.

- **FR-3 Shared component refinement.** Refine existing shared classes (`surface`, `alert`, `badge`, `form-grid`, `field`, `field__label`, `field__input`, `data-table__wrap`, `data-table`, `state-line`, `state-empty`, `detail-row`, `back-link`, `action-link`, `action-row`, `auth-card`, `result-card`, `visually-hidden`, `text-muted-sm`) without renaming required legacy selectors. Add `.badge--skipped` styled with `background-color: var(--color-accent-soft); color: var(--color-accent);` so `skipped` is visually distinct from neutral `pending`/`closed` badges. Keep `hero__btn`, `dashboard__*`, and `app-shell__*` class names and visible copy unchanged.

- **FR-4 Responsive & contrast presentation.** Preserve the existing `@media (max-width: 800px), (max-height: 700px)` block and the `@media (max-width: 620px)` block required by `frontend/src/styles.test.ts` and `frontend/src/components/hero.test.ts`. Refine within those blocks so form grids collapse to one column, tables use `.data-table__wrap { overflow-x: auto }`, cards use reduced tokenized padding, nav gaps tighten, and hero title scales down. Maintain global `:focus-visible` rings using `--focus-ring-width`, `--focus-ring-offset`, and `--color-accent`; disabled buttons and inputs (`button:disabled`, `.hero__btn:disabled`, `.field__input:disabled`, `input:disabled`, `textarea:disabled`) use token-driven opacity/background/cursor styling.

- **FR-5 Check-in flow clarity.** In `frontend/src/routes/CheckInPage.tsx`, preserve the exported `handleCheckInAction(options: HandleCheckInActionOptions): Promise<void>` seam and call `setResultState(null)` as its very first statement on every submit attempt—before `setErrorState(null)`, missing-auth checks, blank-token validation, or `checkInFn` invocation. Export `humanizeCheckInResult(result: string): string` (with `// eslint-disable-next-line react-refresh/only-export-components`) mapping `'already_checked_in'` to `'Already checked in'` and `'checked_in'` (or default) to `'Checked in'`, and render `{humanizeCheckInResult(checkInResult.result)}` inside the result `.badge` (updating `frontend/src/routes/CheckInPage.test.tsx:118` from `'already_checked_in'` to `'Already checked in'`). Remove `autoFocus` from `#qr-token-input`. Preserve `role="status"`, `aria-live="polite"`, `badge--checked-in`, `badge--already-checked-in`, zero `qr_token` disclosure, and all other visible strings.

- **FR-6 Public registration affordance.** In `frontend/src/routes/PublicEventPage.tsx`, export `isRegistrationLocked(status: 'open' | 'closed', registeredCount: number, capacity: number): boolean` returning `true` when `status !== 'open' || registeredCount >= capacity`, and export `ticketDeliveryLabel(emailStatus: string): string` (both with `// eslint-disable-next-line react-refresh/only-export-components`). Consume existing read-only `PublicEventDetail` and `RegistrationReceiptItem` contracts from `frontend/src/api/public.ts`. Disable all four form `<input>` controls as well as the submit `<button>` when `submitting || isRegistrationLocked(...)`. Apply `aria-label={ticketDeliveryLabel(receipt.email_status)}` to the receipt `<section role="status">`; visible receipt text and existing `role="status"`/`role="alert"` behavior remain unchanged. Do not render QR tokens.

- **FR-7 Dashboard pending state.** In `frontend/src/routes/DashboardPage.tsx`, export `isStatusTogglePending(pendingEventId: number | null, eventId: number): boolean` (with `// eslint-disable-next-line react-refresh/only-export-components`). Add optional `initialPendingEventId?: number | null` to `DashboardPageProps` for deterministic `renderToString` testing, and add optional `setPendingEventId?: (id: number | null) => void` to `toggleEventStatusAction` (setting `eventId` before `await setEventStatus(...)` and resetting `null` in `finally`). While pending, set `disabled` and `aria-busy="true"` (`aria-busy={isPending || undefined}`) on the affected event's toggle button only. Add an explanatory `title` (`Open public registration page (/e/${event.slug})`) to `.dashboard__card-share` while preserving its visible text and `href`. Continue to consume `OrganizerEvent` and `GET /api/events`, `POST /api/events/{id}/open`, and `POST /api/events/{id}/close` unchanged.

- **FR-8 Attendee roster state.** In `frontend/src/routes/EventAttendeesPage.tsx`, export `isResendPending(pendingAttendeeId: number | null, attendeeId: number): boolean` and `humanizeEmailStatus(status: string): string` (both with `// eslint-disable-next-line react-refresh/only-export-components`). Add optional `initialPendingAttendeeId?: number | null` to `EventAttendeesPageProps` for `renderToString` testing, and add optional `setPendingAttendeeId?: (id: number | null) => void` to `HandleResendOptions` (setting `attendeeId` before `await resendFn(...)` and resetting `null` in `finally`). While pending, set `disabled` and `aria-busy="true"` (`aria-busy={isPending || undefined}`) on the affected attendee's Resend button only. Keep `<span className={`badge badge--${attendee.email_status}`}>` (backed by `.badge--skipped` from FR-3) and attach `aria-label={humanizeEmailStatus(attendee.email_status)}` and `title={humanizeEmailStatus(attendee.email_status)}` without altering visible `{attendee.email_status}` badge text. Continue to consume read-only `AttendeeItem` and `ResendResponse` from `frontend/src/api/events.ts`.

- **FR-9 Form, login & table accessibility.** Preserve WS9 programmatic associations (`htmlFor`/`id` pairs on the 6 `CreateEventPage` fields and 4 `PublicEventPage` fields; 6 `<th scope="col">` headers and `<caption className="visually-hidden">Attendee roster</caption>` in `EventAttendeesPage`) and complete error/busy linkage:
  - Assign deterministic IDs to rendered error banners (`id="create-event-error"` in `CreateEventPage.tsx`, `id="public-registration-error"` in `PublicEventPage.tsx`, `id="checkin-error"` in `CheckInPage.tsx`, and `id="login-error"` in `LoginPage.tsx`).
  - Set `aria-describedby` on the corresponding form controls (`CreateEventPage`, `PublicEventPage`, `CheckInPage`) and Google sign-in button (`LoginPage`) only when the error banner is rendered (`error ? '<id>' : undefined`).
  - Set `aria-busy={submitting || undefined}` on the submit/sign-in buttons in `CreateEventPage.tsx`, `PublicEventPage.tsx`, `CheckInPage.tsx`, and `LoginPage.tsx`.
  - Add optional `initialError?: string | null` (and `initialSubmitting?: boolean` on `LoginPage`) props to `CreateEventPage` and `LoginPage` so SSR `renderToString` tests can verify conditional `aria-describedby` and `aria-busy` markup without `jsdom`.
  - Keep all error text strings and `role="alert"` semantics unchanged. No new visible strings are introduced except `Checked in` / `Already checked in` in FR-5.

- **FR-10 Verification gate.** Run and verify exit code `0` for `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run lint`, `frontend\node_modules\.bin\eslint.cmd frontend --max-warnings 0`, `npm.cmd --prefix frontend run build`, and `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1`. Confirm zero new commits are created and no backend, API wrapper, or `specs/context.md` files are modified.

## 6. Non-Functional Requirements

- **Security (`S1`–`S12`, Axioms 2, 6, 7):** No auth, ownership, token, or secret handling changes. `PublicShell` remains anonymous and isolated. No QR token is rendered, logged, or added to DOM attributes.
- **Data integrity (Axioms 1, 3, 4; D7, D9, D10):** No schema, migration, capacity, check-in atomicity, timestamp, or email-status transition changes. UI pending state is client-side only and must not alter backend idempotency.
- **Configuration:** No `.env`, `frontend/.env.example`, or deployment configuration changes.
- **Accessibility:** Accent-colored `:focus-visible` rings, associated labels and conditional `aria-describedby` error alerts, scoped table headers with hidden caption, polite result announcements, and `disabled` + `aria-busy="true"` in-flight controls.
- **Performance:** CSS-only presentation plus pure local helpers; no added fetch loops, timers, resize listeners, animations beyond existing transitions, or re-render-heavy state patterns.
- **Compatibility:** React 19.3.x, TypeScript 7.0.2, Vite 8.4.x, React Router 8.5.3, vanilla CSS, Vitest 5.1.2, ESLint 10.15.0 as pinned in `frontend/package.json` (note: `frontend/package.json` pins `react-router` `8.5.3` ahead of the initial `7.18.6` baseline recorded in `specs/tech-stack.md`; `package.json` is runtime truth).

## 7. Acceptance Criteria Checklist

- [ ] Original seven tokens remain byte-identical in `:root`; all 55 existing `REQUIRED_TOKENS` remain in `:root`; the 3 accent tokens are added inside `:root` (58 total custom properties).
- [ ] Accent tokens (`--color-accent`, `--color-accent-hover`, `--color-accent-soft`) drive primary CTAs, active/action links, `:focus-visible` outlines, input focus borders, and `.badge--skipped`.
- [ ] No hex literals outside `:root`; no `@tailwind`; no `prefers-color-scheme`; no inline styles; no new dependencies.
- [ ] All 43 `PRESERVED_SELECTORS` required by `frontend/src/styles.test.ts` remain present and used.
- [ ] `handleCheckInAction(options)` preserves its exported seam signature, clears stale results as its first statement on every submit attempt, removes `autoFocus`, renders humanized `.badge` text (`Checked in` / `Already checked in`), and keeps `role="status"` / `aria-live="polite"` / `.badge--*` assertions green.
- [ ] Closed/full public events disable all four `<input>` controls as well as submit via `isRegistrationLocked`; receipt delivery `aria-label` uses `ticketDeliveryLabel` as non-visible semantics only.
- [ ] Dashboard status toggle and attendee resend isolate pending state per row ID with `disabled` and `aria-busy="true"`, verified via seam tests and SSR `initialPending*` props.
- [ ] `.badge--skipped` exists and uses `var(--color-accent-soft)` and `var(--color-accent)`; `humanizeEmailStatus` is applied via `aria-label`/`title` only.
- [ ] Form, login, check-in, and table a11y associations (`htmlFor`/`id`, conditional `aria-describedby` to deterministic error IDs, `aria-busy`, `scope="col"`, hidden caption) are verified via SSR tests without visible copy drift.
- [ ] Responsive behavior passes at 1366×768 and 390×844 without clipped content.
- [ ] `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run lint`, `frontend\node_modules\.bin\eslint.cmd frontend --max-warnings 0`, `npm.cmd --prefix frontend run build`, and `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` all exit `0`.
- [ ] No git commit is created and `specs/context.md`, backend files, and `frontend/src/api/*` are untouched.
