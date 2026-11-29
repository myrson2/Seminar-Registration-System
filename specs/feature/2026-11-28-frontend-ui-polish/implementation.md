# Frontend UI Polish — Implementation Blueprint

**Feature folder:** `specs/feature/2026-11-28-frontend-ui-polish/`
**Milestone:** M1 / Frontend UI polish (WS9)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Stack & Tooling
React 19.3.1 · TypeScript 7.0.2 · Vite 8.4.0 · React Router 8.5.3 · Vitest 5.1.2 (`environment: 'node'`, `renderToString`) · vanilla CSS.
Owner prerequisite (once): from `frontend/`, `npm.cmd install`. No backend, MySQL, or Firebase service is needed. Gates from repo root: `npm.cmd --prefix frontend run test|lint|build`.

## 2. Architecture & File Structure
```text
frontend/
├── index.html                         (unchanged — title/meta untouched)
├── src/
│   ├── index.css                      MODIFY — tokens, layers, shared classes, 620px query
│   ├── main.tsx                       unchanged — single CSS import
│   ├── styles.test.ts                 CREATE — token/class/a11y contract tests
│   ├── components/
│   │   ├── AppShell.tsx               unchanged — 3-column shell, class contract
│   │   ├── PublicShell.tsx            unchanged — anonymous shell
│   │   └── HeroOverride.tsx           unchanged — hero classes preserved
│   └── routes/
│       ├── LandingPage.tsx            unchanged
│       ├── LoginPage.tsx              MODIFY — inline styles → classes
│       ├── DashboardPage.tsx          MODIFY — inline styles → classes
│       ├── CreateEventPage.tsx        MODIFY — classes + six label/id pairs
│       ├── EventAttendeesPage.tsx     MODIFY — classes + scoped headers/caption
│       ├── CheckInPage.tsx            MODIFY — classes + role/status attributes
│       ├── PublicEventPage.tsx        MODIFY — classes + four label/id pairs
│       └── PlaceholderPage.tsx        MODIFY — inline styles → classes
```
No backend files, no new CSS files, no new dependency manifests.

## 3. Data Schema
Not applicable — no tables, columns, constraints, migrations, or seed data change. The feature consumes only existing API DTOs and never reads or writes `qr_token`.

## 4. Core Logic (`FR-1`…`FR-11`)
Token block (exact additions to the existing seven variables):
```css
:root {
  --color-bg: #f8fafc;
  --color-surface: #ffffff;
  --color-text: #0f172a;
  --color-muted: #64748b;
  --color-primary: #2563eb;
  --color-primary-hover: #1d4ed8;
  --color-border: #e2e8f0;
  --color-surface-alt: #f8fafc;
  --color-footer-text: #94a3b8;
  --color-hover-bg: #f1f5f9;
  --color-hover-border: #cbd5e1;
  --color-error-bg: #fef2f2;
  --color-error-border: #fecaca;
  --color-error-text: #dc2626;
  --color-success-bg: #f0fdf4;
  --color-success-border: #bbf7d0;
  --color-success-text: #166534;
  --color-success-strong-bg: #dcfce7;
  --color-neutral-bg: #f1f5f9;
  --color-neutral-text: #475569;
  --color-neutral-strong-text: #334155;
  --color-warning-bg: #fffbeb;
  --color-warning-border: #fde68a;
  --color-warning-text: #92400e;
  --color-warning-strong-bg: #fef3c7;
  --color-failed-bg: #fee2e2;
  --color-failed-text: #991b1b;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-pill: 999px;
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06);
  --shadow-md: 0 4px 12px rgba(15, 23, 42, 0.08);
  --text-xs: 0.75rem;
  --text-sm: 0.875rem;
  --text-base: 1rem;
  --text-md: 1.0625rem;
  --text-lg: 1.125rem;
  --text-xl: 1.25rem;
  --text-2xl: 1.5rem;
  --text-hero: 2.5rem;
  --transition-fast: 150ms ease;
  --focus-ring-width: 2px;
  --focus-ring-offset: 2px;
  --header-height: 56px;
  --content-max: 960px;
  --hero-max: 1100px;
}
```
Shared class sketch (legacy selectors grouped, never removed):
```css
.surface,
.auth-card,
.result-card,
.dashboard__card,
.dashboard__empty {
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
}
.alert {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  border: 1px solid transparent;
  font-size: var(--text-sm);
}
.alert--error { background: var(--color-error-bg); border-color: var(--color-error-border); color: var(--color-error-text); }
.alert--success { background: var(--color-success-bg); border-color: var(--color-success-border); color: var(--color-success-text); }
.alert--warning { background: var(--color-warning-bg); border-color: var(--color-warning-border); color: var(--color-warning-text); }
.alert--neutral { background: var(--color-neutral-bg); color: var(--color-neutral-text); }
.dashboard__badge,
.badge { display: inline-flex; align-items: center; padding: 2px 10px; border-radius: var(--radius-pill); font-size: var(--text-xs); font-weight: 600; text-transform: capitalize; }
.dashboard__badge--open, .badge--open, .badge--sent, .badge--checked-in { background: var(--color-success-strong-bg); color: var(--color-success-text); }
.dashboard__badge--closed, .badge--closed, .badge--pending { background: var(--color-neutral-bg); color: var(--color-neutral-text); }
.badge--failed { background: var(--color-failed-bg); color: var(--color-failed-text); }
.badge--already-checked-in { background: var(--color-warning-strong-bg); color: var(--color-warning-text); }
.form-grid { display: flex; flex-direction: column; gap: var(--space-4); }
.form-grid--pair { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); }
.field__label { display: block; font-size: var(--text-sm); font-weight: 600; margin-bottom: var(--space-2); }
.field__input { width: 100%; padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); border: 1px solid var(--color-border); font-size: var(--text-base); }
.data-table { width: 100%; border-collapse: collapse; }
.data-table__head { padding: var(--space-3) var(--space-4); font-size: var(--text-xs); color: var(--color-muted); background: var(--color-surface-alt); text-align: left; }
.data-table__cell { padding: var(--space-3) var(--space-4); font-size: var(--text-sm); }
.data-table__wrap { overflow-x: auto; }
.state-line { margin: 0; font-size: var(--text-sm); color: var(--color-muted); }
.detail-row { margin: 0; font-size: var(--text-sm); }
.back-link { font-size: var(--text-sm); color: var(--color-muted); text-decoration: none; }
.action-link { font-size: var(--text-sm); font-weight: 600; color: var(--color-primary); text-decoration: none; }
.action-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
.hero__btn--block { width: 100%; }
.hero__btn--sm { min-height: 34px; padding: 0 var(--space-3); font-size: var(--text-sm); }
.hero__btn:disabled { opacity: 0.6; cursor: not-allowed; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }
a:focus-visible,
button:focus-visible,
input:focus-visible,
textarea:focus-visible,
select:focus-visible { outline: var(--focus-ring-width) solid var(--color-primary); outline-offset: var(--focus-ring-offset); }
@media (max-width: 620px) {
  .form-grid, .form-grid--pair { grid-template-columns: 1fr; display: flex; }
  .site-header { padding: 0 var(--space-4); }
  .app-shell__nav { gap: var(--space-3); }
  .data-table__wrap { overflow-x: auto; }
  .surface, .auth-card, .result-card { padding: var(--space-4); }
  .hero__title { font-size: 1.75rem; }
}
```
Inline-to-class mapping (deterministic, one class per repeated shape):
| Inline shape (source) | Destination class |
|---|---|
| Error alert `#fef2f2/#fecaca/#dc2626` ×8 | `alert alert--error` |
| Success/status `#f0fdf4/#bbf7d0/#166534` ×2 | `alert alert--success` |
| Warning/closed/full notices | `alert alert--warning` / `alert--neutral` |
| Label `display:block; 0.875rem; 600; 6px` ×11 | `field__label` |
| Input `width:100%; 8px 12px; 6px; border; 1rem` ×6 + `inputStyle` ×4 | `field__input` |
| Surface card `var(--color-surface)/border/12px/24-32px` ×7 | `surface` (+ `auth-card`, `result-card` where semantic) |
| Table head/body cells ×11 | `data-table__head`, `data-table__cell`, `data-table__wrap` |
| Back/muted link ×3 | `back-link` / `text-muted-sm` |
| Primary action link ×2 | `action-link` |
| Full-width submit ×2 | `hero__btn--block` |
| Small toggle button | `hero__btn--sm` |
| Loading/empty/detail rows | `state-line`, `state-empty`, `detail-row` |
| Placeholder centered card | `state-empty` |
Attribute mapping: `CreateEventPage` ids `title`, `description`, `location`, `starts_at`, `ends_at`, `capacity`; `PublicEventPage` ids `full_name`, `email`, `organization`, `contact_number`; `EventAttendeesPage` six `<th scope="col">` + `<caption class="visually-hidden">Attendee roster</caption>`; `CheckInPage` result `<div role="status" aria-live="polite" class="result-card">`.

## 5. API Contracts
Not applicable — no HTTP endpoint, request, response, status code, or env variable changes. Consumed interfaces remain: `AppShell({ children, mainClassName? })` with default `landing-main`; `PublicShell({ children })` hardcoding `dashboard-main`; `HeroOverride` with unchanged `hero*` classes; route components with unchanged props and `initialEvent` SSR seam. DOM class contract consumed by tests is FR-4 verbatim.

## 6. Control Flow Sequence
```mermaid
sequenceDiagram
    participant B as Browser
    participant M as main.tsx
    participant A as App / AuthProvider
    participant S as AppShell or PublicShell
    participant R as Route component
    participant C as index.css classes + tokens
    B->>M: load SPA
    M->>C: import index.css once
    M->>A: mount router
    A->>S: render shell (organizer or anonymous)
    S->>R: render route with className-only markup
    R->>C: resolve tokens → computed styles
    C-->>B: focus rings, responsive layout, status badges
```

## 7. Failure Handling
| Scenario | Outcome | Contract |
|---|---|---|
| Token missing/misspelled | Build/test fails in `styles.test.ts` | FR-1 token contract test |
| Legacy class renamed | Existing SSR tests fail | FR-4 preservation check |
| Inline style reintroduced | New `styles.test.ts` fails | FR-5 zero `style=` assertion |
| Narrow viewport 390×844 | Single-column form; table scrolls horizontally | FR-7 media query + manual QA |
| Keyboard focus on input | 2px primary outline with 2px offset | FR-6/NFR focus-visible |
| Check-in repeated scan | Distinct amber `already_checked_in` badge announced | FR-6, FR-11 |
| Dependency added | Rejected in review | FR-9, Axiom 5 |

## 8. Migrations & Test Data Strategy
Not applicable — no Alembic revision, no backend fixtures, no database access. Tests are deterministic static SSR fixtures: `renderToString` with `MemoryRouter` and existing props; `styles.test.ts` reads `index.css` via `node:fs`. No timestamps or network mocks change.
