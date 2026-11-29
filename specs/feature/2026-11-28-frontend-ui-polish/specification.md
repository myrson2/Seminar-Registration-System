# Frontend UI Polish — Specification

**Feature folder:** `specs/feature/2026-11-28-frontend-ui-polish/`
**Milestone:** M1 / Frontend UI polish (WS9)
**Status:** Approved — 2026-11-28
**Estimated effort:** 1 day × 3h (hard cap 4h)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md) · [context](../../context.md)

### 1. Context & Motivation
M1 is complete and verified, but the UI split is inconsistent: `index.css` owns shell/hero/dashboard rules while 122 inline `style={{...}}` objects across seven route files duplicate surface, alert, badge, label, input, and table styling. Status colors are repeated as raw hex at 20+ sites. This feature applies the UI Styling skill's token-driven, accessible, composable-class principles **without a UI framework**, as ratified in `tech-stack.md:12`. It consumes the existing shells, routes, and typed API contracts; it changes no backend behavior. Supersedes nothing; it refines all screens in place.

### 2. Approaches Considered & Decision
| Approach | Summary | Verdict |
|---|---|---|
| SELECTED: Token + shared-class extraction in one `index.css` | Expand `:root` tokens, add composable classes, replace inline styles with `className`, keep every existing class name; add a11y attributes | SELECTED |
| Tailwind v4 + shadcn/ui + Radix | Full skill stack; accessible primitives, utilities | Rejected — conflicts with `tech-stack.md:12` and Axiom 5; risks SSR `renderToString` tests and class assertions; needs a constitution amendment |
| CSS Modules per component | Scoped styles, no new deps | Rejected — breaks BEM class assertions in `hero.test.ts`, `nav.test.ts`, `dashboard.test.ts` |
| Split into `tokens.css` / `base.css` / `components.css` | Cleaner separation | Rejected — more file churn than a 1-day hard cap justifies |
| Keep inline styles and only add colors | Minimal touch | Rejected — leaves duplication and a11y gaps intact |
| Add `prefers-color-scheme` dark theme now | Token overrides for dark | Rejected — out of 1-day scope; tokens are designed to allow it later |

**Decision (SELECTED):** one layered `index.css`, semantic tokens, generic classes aliased to legacy class names, zero inline styles in route components, no dependencies, no dark mode, no copy/route/API changes.

### 3. Goals, Non-goals, Anti-goals
**Goals:** FR-1…FR-13; FR-1 token system; FR-4 removal of all 122 inline styles; FR-6 a11y attribute fixes; FR-12 green `test`/`lint`/`build`.
**Non-goals:** new dependencies, dark mode, route changes, copy changes, backend/DB/API changes, camera scanning, analytics, deployment work.
**Anti-goals:** Tailwind/shadcn/Radix/CSS Modules; remote fonts or images; changing `hero__btn`, `dashboard__*`, `app-shell__*`, `page-shell`, `landing-main`, `dashboard-main`; secrets in frontend; UI framework dependency.

### 4. User Stories
- **US-1** — GIVEN `index.css`, WHEN a developer changes a color, spacing, radius, or shadow token, THEN every screen using that token updates consistently without touching TSX.
- **US-2** — GIVEN the public registration form, WHEN an attendee uses a keyboard or screen reader, THEN each input has an associated label, errors remain `role="alert"`, status notices remain `role="status"`, and focus is visible.
- **US-3** — GIVEN the create-event form, WHEN an organizer fills it, THEN the six fields are programmatically labeled and the error state uses the shared alert class.
- **US-4** — GIVEN the attendee roster, WHEN an organizer views it on a narrow screen, THEN the table remains readable via horizontal scroll with scoped headers and a hidden caption, with no clipped content.
- **US-5** — GIVEN a check-in result, WHEN it appears, THEN it is announced via `role="status"` and `aria-live="polite"` and keeps distinct `checked_in` / `already_checked_in` badge colors.
- **US-6** — GIVEN an existing route/component test, WHEN the refactor lands, THEN all original class names, roles, and visible copy still pass unchanged, and new tests prove the token contract.

### 5. Functional Requirements
- **FR-1** — Extend `:root` in `frontend/src/index.css:1-9` with semantic tokens. Keep all seven existing names/values verbatim. Add: `--color-surface-alt: #f8fafc`, `--color-footer-text: #94a3b8`, `--color-hover-bg: #f1f5f9`, `--color-hover-border: #cbd5e1`, `--color-error-bg: #fef2f2`, `--color-error-border: #fecaca`, `--color-error-text: #dc2626`, `--color-success-bg: #f0fdf4`, `--color-success-border: #bbf7d0`, `--color-success-text: #166534`, `--color-success-strong-bg: #dcfce7`, `--color-neutral-bg: #f1f5f9`, `--color-neutral-text: #475569`, `--color-neutral-strong-text: #334155`, `--color-warning-bg: #fffbeb`, `--color-warning-border: #fde68a`, `--color-warning-text: #92400e`, `--color-warning-strong-bg: #fef3c7`, `--color-failed-bg: #fee2e2`, `--color-failed-text: #991b1b`; spacing `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 20px`, `--space-6: 24px`, `--space-8: 32px`, `--space-12: 48px`; radii `--radius-sm: 6px`, `--radius-md: 8px`, `--radius-lg: 12px`, `--radius-pill: 999px`; `--shadow-sm`, `--shadow-md`; `--text-xs`…`--text-hero`; `--transition-fast: 150ms ease`; `--focus-ring-width: 2px`, `--focus-ring-offset: 2px`; `--header-height: 56px`, `--content-max: 960px`, `--hero-max: 1100px`.
- **FR-2** — Order `index.css` in layers: tokens → base/reset → shell/layout → legacy preserved components → new shared classes → utilities → focus/disabled → responsive media queries. No new files, no comments, no preprocessor.
- **FR-3** — Add shared classes: `.surface`, `.alert` + `.alert--error|success|warning|neutral`, `.badge` + `.badge--open|closed|sent|failed|pending|checked-in|already-checked-in`, `.form-grid`, `.form-grid--pair`, `.field`, `.field__label`, `.field__input`, `.data-table__wrap`, `.data-table`, `.data-table__head`, `.data-table__cell`, `.state-line`, `.state-empty`, `.detail-row`, `.back-link`, `.action-link`, `.action-row`, `.auth-card`, `.result-card`, `.visually-hidden`, `.text-muted-sm`, `.hero__btn--block`, `.hero__btn--sm`.
- **FR-4** — Preserve these exact class names and their selectors: `page-shell`, `site-header`, `site-header__container`, `site-header__logo`, `site-header__email`, `app-shell__left`, `app-shell__nav`, `app-shell__link`, `app-shell__link--active`, `app-shell__auth`, `app-shell__signin`, `app-shell__signout`, `landing-main`, `dashboard-main`, `hero`, `hero__copy`, `hero__title`, `hero__description`, `hero__actions`, `hero__btn`, `hero__btn--primary`, `hero__btn--secondary`, `hero__media`, `hero__image`, `site-footer`, `site-footer__text`, `dashboard`, `dashboard__empty`, `dashboard__empty-title`, `dashboard__empty-subtitle`, `dashboard__section`, `dashboard__section-header`, `dashboard__section-title`, `dashboard__empty-note`, `dashboard__grid`, `dashboard__card`, `dashboard__card-top`, `dashboard__card-title`, `dashboard__card-meta`, `dashboard__card-share`, `dashboard__badge`, `dashboard__badge--open`, `dashboard__badge--closed`. New generic badge styles are grouped with the legacy badge selectors, not substituted for them.
- **FR-5** — Remove all `style={{...}}` objects and the `inputStyle` constant from `LoginPage.tsx`, `CreateEventPage.tsx`, `EventAttendeesPage.tsx`, `CheckInPage.tsx`, `PublicEventPage.tsx`, `DashboardPage.tsx`, `PlaceholderPage.tsx`; replace with FR-3/FR-4 classes. No `style=` attribute remains in SSR markup for those routes.
- **FR-6** — Add a11y attributes only: `htmlFor`/`id` pairs for `title`, `description`, `location`, `starts_at`, `ends_at`, `capacity` in `CreateEventPage.tsx`; for `full_name`, `email`, `organization`, `contact_number` in `PublicEventPage.tsx`; `scope="col"` on all six `<th>` elements and a `.visually-hidden` `<caption>` in `EventAttendeesPage.tsx`; `role="status"` + `aria-live="polite"` on the check-in result card.
- **FR-7** — Keep `html, body { overflow: hidden }`, `#root`/`.page-shell` at `100dvh`, `.landing-main` overflow hidden, `.dashboard-main` overflow-y auto, and the existing `@media (max-width: 800px), (max-height: 700px)` block unchanged in behavior. Add a second `@media (max-width: 620px)` block: `.form-grid`/`.form-grid--pair` → one column, header padding `var(--space-4)`, nav gap `var(--space-3)`, `.data-table__wrap { overflow-x: auto }`, card padding `var(--space-4)`, hero title `1.75rem`. No JS, no resize listeners.
- **FR-8** — No dark mode in this feature. All colors come from tokens so a later `prefers-color-scheme` block can override `:root` in one place.
- **FR-9** — No new npm packages, no `jsdom`, no Testing Library, no remote fonts/images, no new `.env` variables, no backend or Alembic changes.
- **FR-10** — Style existing transient states with classes: loading/empty `.state-line` / `.state-empty`, buttons `.hero__btn:disabled { opacity: .6; cursor: not-allowed }`. Do not introduce new spinner components or change visible strings (`Loading…`, `Submitting…`, `Creating…`, `Verifying…`).
- **FR-11** — Error/success/warning/neutral alerts and all status badges use FR-1 tokens; `#fef2f2/#fecaca/#dc2626`, `#f0fdf4/#bbf7d0/#166534`, `#fffbeb/#fde68a/#92400e`, `#dcfce7/#fee2e2/#f1f5f9/#fef3c7` appear only once, inside the token block.
- **FR-12** — Verification: `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run lint`, `npm.cmd --prefix frontend run build` all pass. New `frontend/src/styles.test.ts` asserts the token/class contract and absence of inline styles.
- **FR-13** — `index.html` `<title>` and meta tags, visible copy, routes, and `ROUTES` constants are untouched.

### 6. Non-Functional Requirements
- No new dependency (Axiom 5, `tech-stack.md:12`); zero network requests added; offline-safe local SVG only.
- No secrets in frontend env or source (S4, Axiom 7); `frontend/.env.example` unchanged.
- `PublicShell` remains free of `Sign in`, organizer email, and `Sign Out` chrome (S1, Axiom 6).
- No data fetching, ownership, or status changes (Axioms 1–4, S5); UI state presentation only.
- Type safety: no `any` added; no TypeScript suppressions; `tsc -b` clean.
- Accessibility: global `a:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible` uses `--focus-ring-*`; existing nav/hero focus rules preserved.
- Tests are part of done (Axiom 8, §7): TDD cycle per task with the exact commands in FR-12.

### 7. Acceptance Criteria Checklist
- [ ] All FR-1 tokens defined; the seven original token lines are byte-identical.
- [ ] `index.css` layered as FR-2; no new CSS files.
- [ ] All FR-3 classes exist; all FR-4 legacy class names still present and used where they were.
- [ ] Zero `style=` occurrences in the seven route files; zero `inputStyle` declarations.
- [ ] Ten label/input pairs associated; six `<th scope="col">` plus hidden caption; check-in result has `role="status"` and `aria-live="polite"`.
- [ ] Existing media query unchanged; new 620px query present; 1366×768 and 390×844 manual QA pass.
- [ ] No dark-mode block, no new dependency, no backend/route/copy changes.
- [ ] `test`, `lint`, `build` green; no commits made by the agent.
