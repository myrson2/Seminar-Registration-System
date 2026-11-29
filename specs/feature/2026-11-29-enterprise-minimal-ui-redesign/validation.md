# Enterprise Minimal UI Redesign — Validation

**Feature folder:** `specs/feature/2026-11-29-enterprise-minimal-ui-redesign/`
**Milestone:** M1 — Workstream WS10 (UI Refinement)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Automated Test Matrix

| Test file / command | Working Dir | Coverage target | Key cases & invariants |
|---|---|---|---|
| `frontend/src/styles.test.ts` via `npm.cmd --prefix frontend run test` | repo root | FR-1, FR-2, FR-3, FR-4, FR-9, US-1, US-2, US-6, US-7 | Original 7 tokens byte-identical; all 55 existing `REQUIRED_TOKENS` + 3 accent tokens (`58` `:root` properties) present; all 43 `PRESERVED_SELECTORS` present; `.hero__btn--primary` & `:focus-visible` consume `var(--color-accent)`; `.badge--skipped` uses `var(--color-accent-soft)` & `var(--color-accent)`; disabled input rules present; zero hex literals outside `:root`; no `@tailwind`; no `prefers-color-scheme`; both media-query strings; zero inline styles in SSR route renders; `LoginPage` `id="login-error"` + `aria-describedby` + `aria-busy` SSR check; check-in `role="status"` / `aria-live="polite"` and distinct badge classes |
| `frontend/src/components/hero.test.ts` | repo root | FR-2, FR-3, US-1 | Single CTA copy/route preserved; `hero`, `hero__copy`, `hero__title`, `hero__actions`, `hero__btn`, `hero__btn--primary`, `hero__media`, `hero__image`, and `800px`/`700px` responsive checks unchanged |
| `frontend/src/components/nav.test.ts` | repo root | FR-2, US-1 | 3-column header grid, `Seminar Hub`, `Home`, `Events`, sign-in/sign-out chrome preserved; no attendee `Register` link; no sidebar introduced |
| `frontend/src/routes/dashboard.test.ts` | repo root | FR-7, US-5 | Owner cards unchanged; `isStatusTogglePending` helper; `toggleEventStatusAction` sets/clears pending ID in `try/finally`; `initialPendingEventId` disables and sets `aria-busy="true"` on only the affected event toggle; share link `title` added without visible copy or `href` change |
| `frontend/src/routes/CheckInPage.test.tsx` | repo root | FR-5, FR-9, US-4, US-6 | `handleCheckInAction(options)` preserves seam signature and calls `setResultState(null)` before auth/blank/API checks; `humanizeCheckInResult` renders `'Checked in'` / `'Already checked in'` in `.badge` (updating line 118 assertion); `badge--checked-in` and `badge--already-checked-in`; `role="status"`; `aria-live="polite"`; no `autofocus`; `id="checkin-error"` + conditional `aria-describedby` on `#qr-token-input`; zero `qr_token` disclosure |
| `frontend/src/routes/PublicEventPage.test.tsx` | repo root | FR-6, FR-9, US-3, US-6 | `isRegistrationLocked` truth table; closed and full states render `disabled` on all 4 `<input>` elements as well as submit `<button>`; `ticketDeliveryLabel` applied only as `aria-label` on receipt `<section role="status">`; preserved 4 `htmlFor`/`id` pairs + conditional `id="public-registration-error"` / `aria-describedby`; visible receipt copy unchanged; zero QR disclosure |
| `frontend/src/routes/EventAttendeesPage.test.tsx` | repo root | FR-8, FR-9, US-5, US-6 | `isResendPending` helper; `handleResendTicketAction` sets/clears pending ID in `try/finally`; `initialPendingAttendeeId` disables and sets `aria-busy="true"` on only the affected attendee Resend button; `email_status = "skipped"` renders `.badge--skipped` plus `humanizeEmailStatus` on `aria-label`/`title` while keeping visible text `skipped`; preserved 6 `scope="col"` headers and `.visually-hidden` caption |
| `frontend/src/routes/CreateEventPage.test.tsx` | repo root | FR-9, US-6 | Preserved 6 `htmlFor`/`id` pairs; `initialError` renders `id="create-event-error"` and links all 6 controls via `aria-describedby="create-event-error"`; visible copy unchanged |
| `frontend/src/context/AuthContext.test.tsx`, `frontend/src/components/PublicShell.test.tsx`, `frontend/src/routes/redirect.test.ts`, `frontend/src/routes/routes.test.ts` | repo root | FR-2, S1–S3, §5 | Memory-only token discipline, anonymous `PublicShell` isolation, protected-route behavior, and 7-route registry unchanged |
| `npm.cmd --prefix frontend run test` | repo root | FR-10 | Full Vitest suite green |
| `npm.cmd --prefix frontend run lint` & `frontend\node_modules\.bin\eslint.cmd frontend --max-warnings 0` | repo root | FR-10 | Zero ESLint errors and zero warnings (including `react-refresh/only-export-components`) |
| `npm.cmd --prefix frontend run build` | repo root | FR-10 | `tsc -b && vite build` clean |
| `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` | repo root | FR-10, S4, §8 | Zero secret violations across tracked and untracked non-ignored files |

## 2. Reference Fixtures

- **Palette tokens (`58` total `:root` custom properties = `55` frozen `REQUIRED_TOKENS` + `3` additive accent tokens):**
  - `--color-accent: #0369A1`
  - `--color-accent-hover: #075985`
  - `--color-accent-soft: #E0F2FE` (paired with `--color-accent` on `.badge--skipped`)
  - Original 7 tokens unchanged byte-for-byte, including `--color-primary: #2563eb` and `--color-primary-hover: #1d4ed8`.
- **Sample event fixture reused from `frontend/src/styles.test.ts`:**
  - `id = 1`, `slug = "k7f2q9ab"`, `title = "Demo Seminar"`, `capacity = 50`, `status = "open"`, `registered_count = 5`.
- **`isRegistrationLocked` truth table:**

| status | registeredCount | capacity | expected |
|---|---:|---:|---|
| `open` | 49 | 50 | `false` |
| `open` | 50 | 50 | `true` |
| `open` | 51 | 50 | `true` |
| `closed` | 0 | 50 | `true` |

- **Helper expectations:**
  - `humanizeCheckInResult('checked_in')` → `'Checked in'`
  - `humanizeCheckInResult('already_checked_in')` → `'Already checked in'`
  - `humanizeEmailStatus('pending')` / `ticketDeliveryLabel('pending')` → `'Ticket email pending'`
  - `humanizeEmailStatus('sent')` / `ticketDeliveryLabel('sent')` → `'Ticket email sent'`
  - `humanizeEmailStatus('failed')` / `ticketDeliveryLabel('failed')` → `'Ticket email failed'`
  - `humanizeEmailStatus('skipped')` / `ticketDeliveryLabel('skipped')` → `'Ticket email delivery skipped'`
  - `isStatusTogglePending(1, 1)` → `true`; `isStatusTogglePending(2, 1)` → `false`; `isStatusTogglePending(null, 1)` → `false`
  - `isResendPending(101, 101)` → `true`; `isResendPending(102, 101)` → `false`; `isResendPending(null, 101)` → `false`
- **Deterministic error banner IDs (`aria-describedby` targets when rendered):**
  - `CreateEventPage`: `create-event-error`
  - `PublicEventPage`: `public-registration-error`
  - `CheckInPage`: `checkin-error`
  - `LoginPage`: `login-error`
- **Check-in fixture values:** `checked_in_at = "2026-11-28T10:00:00"`, `email = "jane@example.com"`; no real QR UUID4 token is rendered or recorded in UI output.
- **Secret discipline:** no real tokens, credentials, real QR UUIDs, or personal emails in tests or docs.

## 3. Mandatory Governance Compliance Matrix

| Rule ID | Invariant (from `specs/constitution.md`) | Enforcement Mechanism | Verification |
|---|---|---|---|
| **Axiom 1** | MySQL is the single source of truth. Email is delivery, never state. | No persistence or delivery logic changes; UI only reflects existing state. | Read-only `frontend/src/api/*` untouched; receipt/roster delivery labels remain non-visible semantics only. |
| **Axiom 2** | Verify server-side. Identity and ownership are checked on every protected action. | No auth bypass; pending UI state never replaces backend authorization. | `AuthContext.test.tsx`, `redirect.test.ts`, existing backend contract unchanged. |
| **Axiom 3** | Relational integrity is enforced by the schema — foreign keys, unique constraints, checks — not only by application code. | No schema, model, or migration changes. | `git status` review; Alembic head remains `001`. |
| **Axiom 4** | Critical actions are idempotent. Duplicate registrations are blocked; check-in is recorded exactly once. | Check-in `setResultState(null)` and pending row disables are presentation-only; server idempotency untouched. | `CheckInPage.test.tsx`, `dashboard.test.ts`, `EventAttendeesPage.test.tsx`; critical backend suite unchanged. |
| **Axiom 5** | Demo-scale simplicity. No queues, caches, microservices, Docker, or premature abstraction in M1. | Vanilla CSS refinement plus 6 pure helpers and optional SSR props; zero new npm packages (`jsdom`/Testing Library excluded). | `frontend/package.json` unchanged; `lint`/`build` clean. |
| **Axiom 6** | Least privilege. Attendees are anonymous; organizers see and modify only their own events. | `PublicShell` isolation and owner-scoped routes/cards unchanged. | `nav.test.ts`, `PublicShell.test.tsx`, `dashboard.test.ts`, `routes.test.ts`. |
| **Axiom 7** | Deployability by configuration. No environment-specific hardcoding; secrets live in env vars. | No `.env` or config changes; no secrets in frontend source. | `scripts/verify-secrets.ps1` exits `0`. |
| **Axiom 8** | Tests are part of done. Critical invariants require automated coverage. | RED → GREEN TDD for T1–T4 using Vitest SSR + seam tests; final `test`/`lint`/`build` gate. | `npm.cmd --prefix frontend run test`, `lint`, `eslint --max-warnings 0`, `build` all exit `0`. |
| **S1** | Firebase Auth is the only authentication mechanism. Only organizers sign in (Google); attendees never authenticate. | Auth flow unchanged; public routes remain anonymous. | `AuthContext.test.tsx`, `PublicShell.test.tsx`, `routes.test.ts`. |
| **S2** | Every protected endpoint uses one shared dependency, `get_current_organizer`, which verifies the Firebase ID token with `firebase-admin`, requires `email_verified`, extracts `uid` and `email`, and upserts the `organizers` row. | Backend auth dependency unchanged; frontend Bearer wrapper unchanged. | Existing backend suite unchanged; `frontend/src/api/*` untouched. |
| **S3** | Organizer identity comes only from verified token claims — never from the request body, query string, or headers. | No identity fields added to UI state or requests. | `client.test.ts`, `apiClient.test.ts`, `redirect.test.ts`. |
| **S4** | No Firebase ID/refresh tokens, service-account JSON, Resend API keys, or database passwords are stored in MySQL, committed to git, or written to logs. | No secret-bearing state or logging added. | `scripts/verify-secrets.ps1`; no QR token in DOM or docs. |
| **S5** | Every organizer resource is ownership-checked. Non-owned resources return **404** to mask existence (IDOR prevention). | No client-side ownership shortcut; pending state keys only to already-loaded owner-scoped IDs. | `dashboard.test.ts`, `EventAttendeesPage.test.tsx`; backend behavior unchanged. |
| **S6** | A duplicate registration returns `409 already_registered` and **never** reveals the existing QR. | Existing error alert retained with `#public-registration-error` linkage; zero QR rendering. | `PublicEventPage.test.tsx`; API error tests unchanged. |
| **S7** | Check-in is atomic and recorded once. A second scan returns `already_checked_in`; a QR belonging to another event returns `wrong_event`. | Prior result cleared first; `.badge` humanizes `checked_in`/`already_checked_in`; request sequence and endpoints unchanged. | `CheckInPage.test.tsx`; backend check-in tests unchanged. |
| **S8** | QR payload is a UUID4 only — no PII. The QR URL is treated as a bearer capability, acceptable for M1. | No QR token rendered in text, `title`, `aria-label`, or DOM attributes. | `CheckInPage.test.tsx`, `PublicEventPage.test.tsx`, `styles.test.ts`. |
| **S9** | CORS origins are configured from env and restricted to the deployed frontend origin. | No CORS/config changes. | Existing backend settings/CORS suite unchanged. |
| **S10** | `ORGANIZER_ALLOWLIST` restricts who may become an organizer; the demo runs with it set. | Login flow unchanged; `#login-error` adds `aria-describedby` association only. | `styles.test.ts` (`LoginPage` SSR check) and backend auth suite unchanged. |
| **S11** | Resend requires a verified sender domain before real attendee delivery. Without an API key, the app falls back to console logging and marks `email_status = skipped`. | `.badge--skipped` (`--color-accent-soft` / `--color-accent`) and non-visible `aria-label`/`title` only; no delivery state mutation. | `styles.test.ts`, `EventAttendeesPage.test.tsx`; backend delivery suite unchanged. |
| **S12** | Public input is validated and normalized: emails trimmed and lowercased; contact number stored as a string. | Form fields and client validation unchanged; only input lock and `#public-registration-error` `aria-describedby` added. | `PublicEventPage.test.tsx`, `CreateEventPage.test.tsx`. |
| **D7** | Alembic is the only schema-change mechanism. `create_all` is forbidden in deployed environments. | No migration or model edits. | `git status` review; Alembic head remains `001`. |
| **D9** | `email_status` is one of `pending \| sent \| failed \| skipped`. A failed email never rolls back a registration. | `ticketDeliveryLabel` and `humanizeEmailStatus` cover all four values; `.badge--skipped` styles `skipped`. | `PublicEventPage.test.tsx`, `EventAttendeesPage.test.tsx`. |
| **D10** | Times are stored as local naive `DATETIME` in M1 under a documented single-timezone assumption; timezone support is deferred. | Timestamp display unchanged; no conversion or timezone logic. | `CheckInPage.test.tsx` fixture uses naive `2026-11-28T10:20:00` / `2026-11-28T10:00:00`. |
| **§5** | API & error semantics (`200`, `201`, `401`, `404`, `409`, `422`; `{code, message}`; no stack traces). | Read-only API wrappers and error rendering retained. | `client.test.ts`, `apiClient.test.ts`, `PublicEventPage.test.tsx`, `CheckInPage.test.tsx`. |
| **§6** | Milestone 1 scope discipline (no camera scan, Docker, queues, rate limiting, CI/CD). | No new dependency, service, route, or M2 feature. | `frontend/package.json` unchanged; `git status` review. |
| **§7** | Quality gate & definition of done. | All automated gates run before handoff. | `test`, `lint`, `eslint --max-warnings 0`, `build`, secret scan all exit `0`. |
| **§8** | Deployment & configuration invariants (env-only config, `.env` gitignored, `.env.example` complete). | No env/config file changes. | `scripts/verify-secrets.ps1` exits `0`. |
| **Milestone scope** | M1 WS10 is UI refinement only. | Five approved flow fixes plus additive CSS; no backend, API wrapper, or route changes. | `git status` review; acceptance checklist in [specification.md](specification.md). |

*Not applicable to this feature:* D1–D6, D8, D11 — no database engine, schema, constraint, row-lock, conditional update, capacity-floor, or slug-generation changes are made.

## 4. Manual QA & Exploratory Runbook

1. Run `npm.cmd --prefix frontend run dev` and open `/` at 1366×768; confirm the single-CTA hero (styled in `#0369A1` `--color-accent`), `#F8FAFC` neutral-dominant presentation, 3-column `#0F172A` top nav, and local hero image render without clipping.
2. Sign in and open `/events`; confirm refined top nav, owner cards, open/closed badges, accent share link (`title` tooltip on hover), attendee link, and check-in link remain readable with unchanged visible copy.
3. On `/events/:eventId/check-in`, submit one ticket, observe `Checked in` or `Already checked in` inside the result badge, then submit a blank or invalid token; confirm the previous result card disappears immediately before the error alert appears.
4. Open `/e/{slug}` for an `open` event with capacity available; confirm all four inputs and submit are enabled and keyboard accessible.
5. Open `/e/{slug}` for a `closed` or full event; confirm all four `<input>` elements as well as the submit `<button>` are disabled and no QR token appears anywhere in the DOM.
6. Toggle an event status and resend one attendee ticket; confirm only the affected row's button disables with `aria-busy="true"` while in flight.
7. Inspect the attendee roster; confirm `email_status = "skipped"` renders `.badge--skipped` (`#E0F2FE` background, `#0369A1` text) with visible text `skipped` and `title="Ticket email delivery skipped"`.
8. Resize to 390×844; confirm forms collapse to one column, attendee table scrolls horizontally, cards retain readable padding, and navigation remains usable.
9. Tab through create-event, public registration, login, attendee, and check-in screens; confirm `--color-accent` focus rings are visible and rendered errors link via `aria-describedby`.
10. Confirm the public attendee page still has no `Sign in`, organizer email, or `Sign Out` chrome.
11. From the repository root, run `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run lint`, `frontend\node_modules\.bin\eslint.cmd frontend --max-warnings 0`, `npm.cmd --prefix frontend run build`, and `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1`; confirm all exit `0`.
12. Run `git status --short`; confirm only intended files changed and no commit was created.
