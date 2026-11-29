# Enterprise Minimal UI Redesign — Implementation Blueprint

**Feature folder:** `specs/feature/2026-11-29-enterprise-minimal-ui-redesign/`
**Milestone:** M1 — Workstream WS10 (UI Refinement)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Stack & Tooling

- **Frontend runner (from repository root):** `npm.cmd --prefix frontend run test|lint|build`
- **Zero-warning lint check (from repository root):** `frontend\node_modules\.bin\eslint.cmd frontend --max-warnings 0`
- **Secret scan (from repository root):** `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1`
- **Runtime truth:** `frontend/package.json` — React 19.3.x, React Router 8.5.3, TypeScript 7.0.2, Vite 8.4.x, Vitest 5.1.2, ESLint 10.15.0, Firebase JS SDK 13.4.0 (`package.json` pins `react-router` `8.5.3` ahead of the initial `7.18.6` baseline in `specs/tech-stack.md`).
- **Component test harness:** Node + `ReactDOMServer.renderToString` + exported async seam functions (no `jsdom` or `@testing-library/react`).
- **ESLint fast-refresh rule:** `frontend/eslint.config.js` enables `'react-refresh/only-export-components': ['warn', { allowConstantExport: true }]`. Every exported function helper in `.tsx` route files **must** carry `// eslint-disable-next-line react-refresh/only-export-components` (matching existing seams).
- **Styling:** Vanilla CSS in `frontend/src/index.css`; no Tailwind, CSS Modules, remote fonts, or UI framework.
- **One-time owner prerequisites:** `npm.cmd install` in `frontend/` if `node_modules` is absent; no `.env` changes and no backend setup required.

## 2. Architecture & File Structure

```text
repo root/
├─ frontend/
│  ├─ package.json                                  # READ ONLY: runtime truth (no new packages)
│  ├─ index.html                                    # READ ONLY: title/meta frozen
│  └─ src/
│     ├─ index.css                                  # MODIFY: 3 accent tokens, accent selector wiring, .badge--skipped, disabled inputs, responsive CSS
│     ├─ styles.test.ts                             # TEST: 7 original + 55 required + 3 accent tokens, 43 selectors, zero inline styles, LoginPage SSR a11y
│     ├─ components/
│     │  ├─ AppShell.tsx                            # READ ONLY: 3-column top nav shell contract
│     │  ├─ HeroOverride.tsx                        # READ ONLY: single CTA contract
│     │  └─ PublicShell.tsx                         # READ ONLY: anonymous public shell isolation
│     ├─ routes/
│     │  ├─ CheckInPage.tsx                         # MODIFY: setResultState(null) first in handleCheckInAction, humanizeCheckInResult, remove autoFocus, #checkin-error a11y, optional initialError
│     │  ├─ CheckInPage.test.tsx                    # TEST: stale-result clear across all paths, humanized badge ('Already checked in' on line 118), #checkin-error a11y
│     │  ├─ PublicEventPage.tsx                     # MODIFY: isRegistrationLocked (locks 4 inputs + submit), ticketDeliveryLabel aria-label, #public-registration-error a11y
│     │  ├─ PublicEventPage.test.tsx                 # TEST: closed/full 4-input + submit disabled state, receipt aria-label, #public-registration-error linkage
│     │  ├─ DashboardPage.tsx                        # MODIFY: isStatusTogglePending, initialPendingEventId prop, toggleEventStatusAction pending callback, share-link title
│     │  ├─ dashboard.test.ts                        # TEST: row-isolated pending toggle + aria-busy, share-link title, preserved owner cards
│     │  ├─ EventAttendeesPage.tsx                   # MODIFY: isResendPending, humanizeEmailStatus aria-label/title, initialPendingAttendeeId prop, handleResendTicketAction pending callback
│     │  ├─ EventAttendeesPage.test.tsx              # TEST: row-isolated pending resend + aria-busy, .badge--skipped, non-visible status labels, preserved WS9 table a11y
│     │  ├─ CreateEventPage.tsx                      # MODIFY: optional initialError prop, #create-event-error + conditional aria-describedby on 6 fields, submit aria-busy
│     │  ├─ CreateEventPage.test.tsx                 # TEST: preserved 6 htmlFor/id pairs + conditional #create-event-error aria-describedby
│     │  └─ LoginPage.tsx                            # MODIFY: optional initialError/initialSubmitting props, #login-error + conditional aria-describedby & aria-busy on sign-in button
│     └─ api/
│        ├─ events.ts                                # READ ONLY: EventDetail, EventSummaryItem, AttendeeItem, ResendResponse, CheckInResult
│        └─ public.ts                                # READ ONLY: PublicEventDetail, CreateRegistrationInput, RegistrationReceiptItem
├─ specs/
│  ├─ feature/2026-11-29-enterprise-minimal-ui-redesign/
│  │  ├─ specification.md
│  │  ├─ plan.md
│  │  ├─ implementation.md
│  │  ├─ task.md
│  │  └─ validation.md
│  └─ context.md                                    # READ ONLY during Day 1 tasks
└─ scripts/
   └─ verify-secrets.ps1                             # READ ONLY: final secret scan gate
```

## 3. Data Schema

No new tables, columns, indexes, relationships, or Alembic revisions are introduced. Alembic head remains `001` per D7. This feature consumes only existing read-only frontend DTO fields:

| Frontend Type (`frontend/src/api/*`) | Field & Values | Use in This Feature |
|---|---|---|
| `PublicEventDetail` / `OrganizerEvent` | `status: 'open' \| 'closed'` | Locks public registration inputs/submit; dashboard toggle state |
| `PublicEventDetail` / `OrganizerEvent` | `capacity: number` (> 0) | Locks public registration UI when `registered_count >= capacity` |
| `PublicEventDetail` / `OrganizerEvent` | `registered_count: number` | Capacity comparison and dashboard display |
| `RegistrationReceiptItem` | `email_status: 'pending' \| 'sent' \| 'failed' \| 'skipped'` | Receipt `<section role="status">` `aria-label` via `ticketDeliveryLabel` |
| `AttendeeItem` | `email_status: 'pending' \| 'sent' \| 'failed' \| 'skipped'` | Roster `.badge--${email_status}` (including `.badge--skipped`) + `aria-label`/`title` via `humanizeEmailStatus` |
| `ResendResponse` | `email_status: string` | Updates row `email_status` after pending state clears |
| `CheckInResult` | `result: 'checked_in' \| 'already_checked_in'` | Humanized `.badge` label (`Checked in` / `Already checked in`) after clearing prior result |

No `qr_token` field is rendered, copied to a new UI state object, added to a DOM attribute, or logged.

## 4. Core Logic & Exact Contracts

### 4.1 Palette Token & Selector Contract (`FR-1`–`FR-4`)

`frontend/src/index.css` `:root` additions only (appended to the 55 existing `REQUIRED_TOKENS` for 58 total `:root` properties):

```css
--color-accent: #0369A1;
--color-accent-hover: #075985;
--color-accent-soft: #E0F2FE;
```

Original seven tokens remain byte-identical inside `:root`:

```css
--color-bg: #f8fafc;
--color-surface: #ffffff;
--color-text: #0f172a;
--color-muted: #64748b;
--color-primary: #2563eb;
--color-primary-hover: #1d4ed8;
--color-border: #e2e8f0;
```

Deterministic selector mapping for the 50/30/20 palette (`US-2`):

| Selector(s) | Token Rules |
|---|---|
| `html, body` / `.surface, .auth-card, .result-card, .dashboard__card, .dashboard__empty` | `var(--color-bg)` (`#f8fafc`) / `var(--color-surface)` (`#ffffff`) + `1px solid var(--color-border)` (50% neutral breathing room) |
| `.site-header__logo`, `.page-title`, `.section-title`, `.dashboard__card-title`, `.field__label`, `.data-table__cell strong` | `var(--color-text)` (`#0f172a`) (30% structure/hierarchy) |
| `.hero__btn--primary` | `background-color: var(--color-accent); border: 1px solid var(--color-accent); color: var(--color-surface);` |
| `.hero__btn--primary:hover` | `background-color: var(--color-accent-hover); border-color: var(--color-accent-hover);` |
| `.app-shell__link--active` | `color: var(--color-accent); font-weight: 600;` |
| `.dashboard__card-share`, `.action-link` | `color: var(--color-accent);` (`:hover` → `color: var(--color-accent-hover); text-decoration: underline;`) |
| `.badge--skipped` | `background-color: var(--color-accent-soft); color: var(--color-accent);` |
| `.field__input:focus-visible` | `border-color: var(--color-accent); outline: var(--focus-ring-width) solid var(--color-accent); outline-offset: var(--focus-ring-offset);` |
| `:focus-visible` (shell links/buttons, `.hero__btn`, global `a, button, input, textarea, select`) | `outline: var(--focus-ring-width) solid var(--color-accent); outline-offset: var(--focus-ring-offset);` |
| `.field__input:disabled, input:disabled, textarea:disabled, select:disabled` | `background-color: var(--color-neutral-bg); color: var(--color-muted); opacity: 0.7; cursor: not-allowed;` |

No hex literal appears after `:root` closes.

### 4.2 Check-in Result Ordering & Badge Humanization (`FR-5`)

Pure helper and preserved exported seam in `frontend/src/routes/CheckInPage.tsx`:

```ts
// eslint-disable-next-line react-refresh/only-export-components
export function humanizeCheckInResult(result: string): string {
  return result === 'already_checked_in' ? 'Already checked in' : 'Checked in';
}

// eslint-disable-next-line react-refresh/only-export-components
export async function handleCheckInAction({
  token,
  eventId,
  qrToken,
  checkInFn = checkInAttendee,
  setResultState,
  setErrorState,
  clearInputState,
}: HandleCheckInActionOptions): Promise<void> {
  setResultState(null);
  setErrorState(null);

  if (!token) {
    setErrorState('Authentication required. Please sign in again.');
    return;
  }

  const trimmed = qrToken.trim();
  if (!trimmed) {
    setErrorState('Invalid QR token');
    return;
  }

  // ...existing try/catch calling checkInFn(token, eventId, trimmed) unchanged
}
```

Component & test invariants:
- `CheckInPageProps` adds optional `initialError?: string | null` (initializing `checkInError`) for SSR `aria-describedby` tests.
- `setResultState(null)` executes before `setErrorState(null)`, auth checks, blank checks, and `checkInFn`, ensuring stale results clear on every submit attempt.
- Result badge renders `<span className={...}>{humanizeCheckInResult(checkInResult.result)}</span>` (`Checked in` / `Already checked in`).
- `CheckInPage.test.tsx:118` updates `expect(html).toContain('already_checked_in')` → `expect(html).toContain('Already checked in')`, keeping `expect(html).toContain('badge--already-checked-in')`.
- `autoFocus` is removed from `#qr-token-input`.
- Error alert adds `id="checkin-error"`, and `#qr-token-input` sets `aria-describedby={checkInError ? 'checkin-error' : undefined}`.
- Submit button sets `aria-busy={submitting || undefined}`.
- `qr_token` is never rendered.

### 4.3 Public Registration Lock & Delivery Semantics (`FR-6`)

Pure helpers in `frontend/src/routes/PublicEventPage.tsx`:

```ts
// eslint-disable-next-line react-refresh/only-export-components
export function isRegistrationLocked(
  status: 'open' | 'closed',
  registeredCount: number,
  capacity: number
): boolean {
  return status !== 'open' || registeredCount >= capacity;
}

// eslint-disable-next-line react-refresh/only-export-components
export function ticketDeliveryLabel(emailStatus: string): string {
  if (emailStatus === 'sent') return 'Ticket email sent';
  if (emailStatus === 'failed') return 'Ticket email failed';
  if (emailStatus === 'skipped') return 'Ticket email delivery skipped';
  return 'Ticket email pending';
}
```

Invariants in `PublicEventView`:
- `const isLocked = isRegistrationLocked(event.status, event.registered_count, event.capacity);`
- All four `<input>` elements (`full_name`, `email`, `organization`, `contact_number`) as well as the submit `<button>` set `disabled={submitting || isLocked}` (submit button also sets `aria-busy={submitting || undefined}`).
- Receipt `<section role="status" aria-label={ticketDeliveryLabel(receipt.email_status)} className="surface alert--success form-grid">` exposes delivery meaning purely as non-visible semantics; visible receipt copy remains unchanged.
- Error alert adds `id="public-registration-error"`, and all four inputs set `aria-describedby={error ? 'public-registration-error' : undefined}`.
- Duplicate/closed/full error mapping remains server-owned per §5.

### 4.4 Organizer Pending State (`FR-7`, `FR-8`)

Helpers and seam updates in `frontend/src/routes/DashboardPage.tsx` and `frontend/src/routes/EventAttendeesPage.tsx`:

```ts
// DashboardPage.tsx
// eslint-disable-next-line react-refresh/only-export-components
export function isStatusTogglePending(
  pendingEventId: number | null,
  eventId: number
): boolean {
  return pendingEventId === eventId;
}

// eslint-disable-next-line react-refresh/only-export-components
export async function toggleEventStatusAction(
  token: string | null,
  eventId: number,
  currentStatus: 'open' | 'closed',
  setEventsState: React.Dispatch<React.SetStateAction<OrganizerEvent[]>>,
  setErrorState: (err: string | null) => void,
  setPendingEventId?: (id: number | null) => void
): Promise<void> {
  if (!token) return;
  const newStatus = currentStatus === 'open' ? 'closed' : 'open';
  setPendingEventId?.(eventId);
  try {
    const updated = await setEventStatus(token, eventId, newStatus);
    setEventsState((prev) =>
      prev.map((e) => (e.id === eventId ? { ...e, status: updated.status } : e))
    );
  } catch (err: unknown) {
    setErrorState(err instanceof Error ? err.message : 'Failed to update event status.');
  } finally {
    setPendingEventId?.(null);
  }
}
```

```ts
// EventAttendeesPage.tsx
// eslint-disable-next-line react-refresh/only-export-components
export function isResendPending(
  pendingAttendeeId: number | null,
  attendeeId: number
): boolean {
  return pendingAttendeeId === attendeeId;
}

// eslint-disable-next-line react-refresh/only-export-components
export function humanizeEmailStatus(status: string): string {
  if (status === 'sent') return 'Ticket email sent';
  if (status === 'failed') return 'Ticket email failed';
  if (status === 'skipped') return 'Ticket email delivery skipped';
  return 'Ticket email pending';
}
```

Invariants:
- `DashboardPageProps` adds `initialPendingEventId?: number | null`; `EventAttendeesPageProps` adds `initialPendingAttendeeId?: number | null`; `HandleResendOptions` adds `setPendingAttendeeId?: (id: number | null) => void` wrapped in `try / finally`.
- Only the matching row's action `<button>` sets `disabled={isPending}` and `aria-busy={isPending || undefined}`.
- `.dashboard__card-share` adds `title={`Open public registration page (/e/${event.slug})`}` with unchanged visible text and `to={`/e/${event.slug}`}`.
- Roster email badge renders `<span className={`badge badge--${attendee.email_status}`} aria-label={humanizeEmailStatus(attendee.email_status)} title={humanizeEmailStatus(attendee.email_status)}>{attendee.email_status}</span>`.

### 4.5 Accessible Forms, Login & Tables (`FR-9`)

Preserved from WS9 (`2026-11-28-frontend-ui-polish`):
- `CreateEventPage`: `htmlFor`/`id` pairs on `title`, `description`, `location`, `starts_at`, `ends_at`, `capacity`.
- `PublicEventPage`: `htmlFor`/`id` pairs on `full_name`, `email`, `organization`, `contact_number`.
- `EventAttendeesPage`: 6 `<th scope="col" className="data-table__head">` headers and `<caption className="visually-hidden">Attendee roster</caption>`.

Added in WS10:
- `CreateEventPage` accepts `{ initialError?: string | null }`; renders `<div id="create-event-error" role="alert" className="alert alert--error">{error}</div>`; sets `aria-describedby={error ? 'create-event-error' : undefined}` on all 6 controls; sets `aria-busy={submitting || undefined}` on submit button.
- `LoginPage` accepts `{ initialError?: string | null; initialSubmitting?: boolean }`; renders `<div id="login-error" role="alert" className="alert alert--error">{error}</div>`; sets `aria-describedby={error ? 'login-error' : undefined}` and `aria-busy={submitting || undefined}` on the Google sign-in button.
- `PublicEventPage` and `CheckInPage` wire `#public-registration-error` and `#checkin-error` as detailed in §§4.2–4.3.

## 5. API Contracts

No API endpoint or frontend wrapper in `frontend/src/api/` is added, removed, or altered. Existing read-only contracts consumed by this feature:

```jsonc
// GET /api/public/events/{slug} -> 200 PublicEventDetail (frontend/src/api/public.ts)
{
  "slug": "k7f2q9ab",
  "title": "Demo Seminar",
  "description": "Public test",
  "location": "Hall A",
  "starts_at": "2026-12-10T09:00:00",
  "ends_at": "2026-12-10T12:00:00",
  "capacity": 50,
  "status": "open",
  "registered_count": 5
}
```

```jsonc
// POST /api/public/events/{slug}/registrations -> 201 RegistrationReceiptItem (frontend/src/api/public.ts)
{
  "id": 42,
  "full_name": "Ada Lovelace",
  "email": "ada@example.com",
  "event_title": "Demo Seminar",
  "registered_at": "2026-11-27T10:15:00",
  "email_status": "pending"
}
```

```jsonc
// POST /api/events/{event_id}/check-in -> 200 CheckInResult (frontend/src/api/events.ts)
{
  "result": "already_checked_in",
  "checked_in_at": "2026-11-28T10:00:00",
  "attendee": {
    "full_name": "Dr. Jane",
    "email": "jane@example.com",
    "checked_in_at": "2026-11-28T10:00:00"
  }
}
```

```jsonc
// GET /api/events/{id}/registrations -> 200 AttendeeItem[] (frontend/src/api/events.ts)
[
  {
    "id": 101,
    "full_name": "Dr. Jane",
    "email": "jane@example.com",
    "organization": "Example Org",
    "contact_number": "09171234567",
    "qr_token": "<redacted-opaque-token>",
    "email_status": "skipped",
    "registered_at": "2026-11-27T09:00:00",
    "checked_in_at": null
  }
]
```

```jsonc
// POST /api/events/{id}/registrations/{rid}/resend -> 200 ResendResponse (frontend/src/api/events.ts)
{
  "registration_id": 101,
  "email_status": "skipped"
}
```

Error envelope remains `{ "code": "...", "message": "..." }` with existing §5 status mapping (`401`, `404`, `409`, `422`). The frontend must not reinterpret or suppress server errors.

## 6. Control Flow Sequence

```mermaid
sequenceDiagram
    participant U as Organizer or Attendee
    participant R as React Route
    participant H as Pure UI Helper
    participant A as Frontend API Client
    participant F as FastAPI Router
    participant G as get_current_organizer
    participant S as Service Layer
    participant Repo as Repository
    participant DB as MySQL 8

    U->>R: View or submit UI action
    R->>H: Compute lock, pending, or humanized state
    H-->>R: Presentation / aria state
    R->>A: Typed request when action allowed
    alt Protected organizer route
        A->>F: Bearer token request
        F->>G: Verify Firebase token + organizer identity
        G-->>F: current_organizer
    else Public attendee route
        A->>F: Anonymous request
    end
    F->>S: Existing business logic
    S->>Repo: Existing queries / conditional update
    Repo->>DB: Read or transactional write
    DB-->>Repo: Rows / rowcount
    Repo-->>S: Result
    S-->>F: Domain result or DomainError
    F-->>A: 200/201/401/404/409/422 envelope
    A-->>R: Typed response/error mapping
    R-->>U: Refined status, badge, focus, or cleared pending state
```

## 7. Failure Handling

| Scenario | UI Outcome | Error Code / Message | Rule |
|---|---|---|---|
| Previous check-in result visible, new scan submitted (valid, blank, missing auth, or API error) | Prior result cleared via `setResultState(null)` before validation/API work | Existing error text unchanged; `#checkin-error` linked via `aria-describedby` | FR-5, FR-9 |
| Closed or full public event | All 4 inputs and submit disabled; semantic locked notice | Server still returns `409 event_closed` / `409 event_full` if bypassed | §5, FR-6 |
| Duplicate public registration | Existing error alert retained with `#public-registration-error` field linkage | `409 already_registered`, zero QR disclosure | S6, §5, FR-9 |
| Wrong-event or unknown QR token | Prior result cleared; existing human-readable error retained | `409 wrong_event` / `404 not_found` | S7, §5 |
| Status toggle request in flight | Only affected event's toggle disabled with `aria-busy="true"`; cleared in `finally` | Existing error mapping on failure | FR-7 |
| Resend request in flight | Only affected attendee's resend button disabled with `aria-busy="true"`; cleared in `finally` | Existing `pending`/`sent`/`failed`/`skipped` status retained | D9, FR-8 |
| Email delivery skipped without API key | `.badge--skipped` (`--color-accent-soft` / `--color-accent`) plus non-visible `aria-label`/`title` | `email_status = "skipped"` | S11, D9, FR-3, FR-8 |
| Cross-owner event or attendee access | No UI bypass; server 404 preserved | `404 event_not_found` / `404 registration_not_found` | S5 |
| Missing, invalid, or non-allowlisted Firebase token | Existing redirect / `#login-error` alert linked via `aria-describedby` | `401` / `403 organizer_not_allowed` from API | S1–S3, S10, FR-9 |

## 8. Migrations & Test Data Strategy

- **Migrations:** None. Alembic head remains `001` (D7); no backend migration file may be created or edited.
- **Fixtures:** Reuse existing SSR/seam fixtures in `frontend/src/styles.test.ts`, `frontend/src/routes/CheckInPage.test.tsx`, `frontend/src/routes/PublicEventPage.test.tsx`, `frontend/src/routes/dashboard.test.ts`, `frontend/src/routes/EventAttendeesPage.test.tsx`, and `frontend/src/routes/CreateEventPage.test.tsx`, augmented only with optional `initialPendingEventId`, `initialPendingAttendeeId`, `initialError`, and `initialSubmitting` props.
- **Deterministic values:** `slug = "k7f2q9ab"`, `event id = 1`, `attendee id = 101`, `capacity = 50`, `registered_count = 5`, `checked_in_at = "2026-11-28T10:00:00"`, emails on `@example.com`, placeholder non-UUID token strings in roster mocks (`"qr-101"`).
- **Cleanup:** No temporary files; no `.env` edits; no backend database access; no `frontend/src/api/*` edits; no new commits.
