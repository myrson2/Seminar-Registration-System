# Frontend UI Polish — Validation

**Feature folder:** `specs/feature/2026-11-28-frontend-ui-polish/`
**Milestone:** M1 / Frontend UI polish (WS9)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Automated Test Matrix
| Test file | Coverage target | Key cases and invariants |
|---|---|---|
| `frontend/src/styles.test.ts` (create) | FR-1, FR-2, FR-4, FR-5, FR-11 | All tokens present; original seven lines byte-identical; no hex outside `:root`; FR-3 + FR-4 selectors present; zero `style=` in SSR output for the seven refactored routes; distinct check-in badge classes |
| `frontend/src/routes/dashboard.test.ts` (regression) | FR-4, FR-7 | `.dashboard__empty` still read from `index.css`; `dashboard__card` and `hero__btn` classes intact; shell layout rules unchanged |
| `frontend/src/components/hero.test.ts` (regression) | FR-4 | `hero__btn`, `hero__btn--primary`, `hero__image` alt/width/height preserved |
| `frontend/src/components/nav.test.ts` (regression) | FR-4 | `app-shell__left`/`nav`/`auth` order and active class unchanged |
| `frontend/src/components/PublicShell.test.tsx` (regression) | S1, Axiom 6 | `page-shell`, `site-header__logo` present; no auth chrome |
| `frontend/src/routes/CreateEventPage.test.tsx` (modify) | FR-6, US-3 | Six `htmlFor`/`id` pairs; error `role="alert"`; visible copy unchanged |
| `frontend/src/routes/PublicEventPage.test.tsx` (modify) | FR-5, FR-6, US-2 | Four label pairs; no `style=`/`inputStyle`; `role="alert"`, `role="status"` sites preserved; no `qr_token` |
| `frontend/src/routes/EventAttendeesPage.test.tsx` (modify) | FR-6, US-4 | Six `scope="col"` headers, hidden caption, table wrap class; badges unchanged |
| `frontend/src/routes/CheckInPage.test.tsx` (modify) | FR-6, FR-11, US-5 | Result `role="status"` + `aria-live="polite"`; distinct green/amber badges; no `qr_token` |
| `frontend/src/routes/routes.test.ts` (regression) | FR-13 | Seven routes and `ROUTES` constants unchanged |
| `npm.cmd --prefix frontend run lint` | Axiom 8, §7 | ESLint: 0 errors, 0 warnings |
| `npm.cmd --prefix frontend run build` | Axiom 8 | `tsc -b && vite build` clean; no new dependency |

## 2. Reference Fixtures
Frozen expectations (no timestamps, no DB, no network):
```text
ORIGINAL_TOKENS = {
  "--color-bg": "#f8fafc",
  "--color-surface": "#ffffff",
  "--color-text": "#0f172a",
  "--color-muted": "#64748b",
  "--color-primary": "#2563eb",
  "--color-primary-hover": "#1d4ed8",
  "--color-border": "#e2e8f0"
}
ERROR_ALERT = ["--color-error-bg", "--color-error-border", "--color-error-text"]
SUCCESS_BADGE = ["--color-success-strong-bg", "--color-success-text"]
WARNING_BADGE = ["--color-warning-strong-bg", "--color-warning-text"]
CREATE_IDS = ["title", "description", "location", "starts_at", "ends_at", "capacity"]
PUBLIC_IDS = ["full_name", "email", "organization", "contact_number"]
ATTENDEE_HEADERS = 6
CHECKIN_RESULT = { role: "status", ariaLive: "polite" }
BREAKPOINTS = ["(max-width: 800px), (max-height: 700px)", "(max-width: 620px)"]
FORBIDDEN = ["Tailwind", "shadcn", "Radix", "jsdom", "@testing-library/react", "prefers-color-scheme"]
```

## 3. Mandatory Governance Compliance Matrix
| Rule ID | Invariant (verbatim) | Enforcement | Verification |
|---|---|---|---|
| Axiom 1 | MySQL is the single source of truth. Email is delivery, never state. | No data writes; presentation-only refactor | Diff review — no backend files |
| Axiom 2 | Verify server-side. Identity and ownership are checked on every protected action. | Auth flow untouched; `ProtectedRoute` unchanged | `routes.test.ts`, `redirect.test.ts` |
| Axiom 3 | Relational integrity is enforced by the schema — foreign keys, unique constraints, checks — not only by application code. | No schema change | No Alembic revision in diff |
| Axiom 4 | Critical actions are idempotent. Duplicate registrations are blocked; check-in is recorded exactly once. | No service logic changed | WS5/WS7 suites remain green |
| Axiom 5 | Demo-scale simplicity. No queues, caches, microservices, Docker, or premature abstraction in M1. | Single `index.css`, no new dependency | Package manifest diff + manual QA |
| Axiom 6 | Least privilege. Attendees are anonymous; organizers see and modify only their own events. | `PublicShell` isolation preserved | `PublicShell.test.tsx` |
| Axiom 7 | Deployability by configuration. No environment-specific hardcoding; secrets live in env vars. | No env file change; no secrets in CSS/TSX | `.env.example` diff + secret scanner |
| Axiom 8 | Tests are part of done. Critical invariants require automated coverage. | TDD steps in `plan.md`; new `styles.test.ts` | `npm.cmd --prefix frontend run test` |
| S1 | Firebase Auth is the only authentication mechanism. Only organizers sign in (Google); attendees never authenticate. | No auth UI added to public pages | `PublicShell.test.tsx` |
| S4 | No Firebase ID/refresh tokens, service-account JSON, Resend API keys, or database passwords are stored in MySQL, committed to git, or written to logs. | No token/QR value rendered or logged | `PublicEventPage.test.tsx`, `CheckInPage.test.tsx` |
| S5 | Every organizer resource is ownership-checked. Non-owned resources return 404 to mask existence (IDOR prevention). | No fetch/ownership code changed | Backend suites unchanged |
| S9 | CORS origins are configured from env and restricted to the deployed frontend origin. | No new network request or origin | Diff review |
| §7 quality gate | Every task is done only when code, tests, migrations (if schema changed), and docs are complete. | Five-file suite + validation evidence | This matrix + DoD checkboxes |
| §9 | Amendments require explicit approval. Deviations should be recorded as ADRs under `specs/adr/`. | No amendment: vanilla CSS retained | `tech-stack.md:12` unchanged |
| tech-stack.md:12 | Vanilla CSS — no UI framework dependency | Tailwind/shadcn/Radix/CSS Modules rejected | Manifest + `styles.test.ts` forbidden list |
| Milestone scope | M1 polish only; dark mode, camera scanning, deployment, analytics deferred | FR-8/FR-9 exclusions | Acceptance checklist |

*Not applicable: Axioms 3–4 beyond “no schema change”, S2–S3, S6–S8, S10–S12, D1–D11, §5–§6, §8 — this feature changes no auth flow, API contract, email, schema, or environment configuration.*

## 4. Manual QA & Exploratory Runbook
1. Run `npm.cmd --prefix frontend run dev`; open `/` at 1366×768 — hero, 56px header, and one-line footer fit without page scroll.
2. Tab through `/` — visible 2px blue focus ring on logo, nav, and CTA.
3. Open `/login` — error state uses tokenized red alert; button disabled state is visibly muted.
4. Open `/events` — existing card grid, open/closed badges, and share links render identically to pre-refactor screenshots.
5. Open `/events/new` — tab through six fields; each label focuses its input; submit disabled state is visible.
6. Open `/events/:id/attendees` — table headers are scoped, email-status badges remain green/amber/red/neutral; at 390×844 the table scrolls horizontally with no clipping.
7. Open `/events/:id/check-in` — submit a known token; result card announces `checked_in` (green) and a repeat scan announces `already_checked_in` (amber).
8. Open `/e/:slug` — four labeled fields; closed/full notices remain readable; no auth chrome appears.
9. In DevTools, confirm no element on the seven refactored routes has an inline `style` attribute and no remote font/image request is made.
10. Run `npm.cmd --prefix frontend run test`, `lint`, `build` — all green; confirm no commits were made.
