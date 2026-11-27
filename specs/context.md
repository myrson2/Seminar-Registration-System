# Project Context & Living Record — Seminar Registration System

**Last Updated:** 2026-11-27
**Milestone:** M1 — Milestone 1 (Local Demo)

---

## 1. Executive Summary

Milestone 1 Workstream 1 (WS1 Foundation), the **Landing Page UI** feature, **Workstream 2 (WS2: Data Layer)**, **Workstream 3 (WS3: Auth - Organizer Google Login & Allowlist)**, the **App Shell & Dashboard** feature (`2026-11-27-app-shell-dashboard`), **Workstream 4 (WS4: Organizer Events - `2026-11-27-ws4-organizer-events`)**, and **Workstream 5 (WS5: Public Registration - `2026-11-27-ws5-public-registration`)** have been completely implemented and validated. The repository features:
- A test-driven FastAPI backend skeleton with Pydantic settings, standardized error envelope, CORS restriction, and database plumbing.
- Complete relational data models (`Organizer`, `Event`, `Registration`) with table check constraints, foreign keys, cascade deletions, and unique constraints.
- Initial versioned Alembic schema revision (`001_initial_schema.py`) producing DDL for MySQL 8 InnoDB `utf8mb4`.
- Reusable, guarded test database fixtures supporting both real test databases (strictly validated by `assert_test_database_url`) and zero-setup in-memory SQLite fixtures with foreign keys and check constraints enforced.
- A complete authentication layer for organizers:
  - **Backend:** `firebase-admin` server-side token verification, `get_current_organizer` shared dependency (S2), allowlist enforcement (S10) with 403 `organizer_not_allowed`, and `GET /api/auth/me` with idempotent upsert into `organizers`.
  - **Frontend:** Firebase JS SDK (`13.4.0`), `AuthContext` with memory-only token storage (S4), `/login` page with Google popup login, allowlist error feedback, safe internal return-path resolution (`resolveReturnPath`), and authenticated back-navigation redirect guard (`ProtectedRoute` + `LoginPage`).
- A unified Vite + React + TypeScript App Shell & Organizer Dashboard:
  - **Single-CTA Hero (`HeroOverride`):** Replaces the earlier two-button hero with one `View the app` primary action routing to `/events` when signed in or `/login?next=/events` when signed out, keeping local `hero.svg` and single-line footer.
  - **Shared Navigation Shell (`AppShell`):** 3-column header grid with `Seminar Hub` logo left, centered `Home` (`/`) and `Events` (`/events`) links, and right-aligned `Sign in` (when signed out) or organizer email + `Sign Out` (when signed in), with no attendee registration (`Register`) link (S1).
  - **Organizer Dashboard (`DashboardPage`):** Centered `Create Event` (`/events/new`) action above an empty `"Your events"` section when no events exist, owner-scoped event cards (title, naive local date, status badge, `registered_count/capacity`, `/e/:slug` share link) populated via `GET /api/events` with `Authorization: Bearer <token>`, Open/Close status toggle actions, and a link to View Attendees.
- Complete Organizer Event lifecycle management (WS4):
  - **Backend API & Service:**
    - `POST /api/events` (create event with auto-generated 8-character base62 slug per D11 and collision retry loop).
    - `GET /api/events` (owner-scoped listing with SQL `LEFT OUTER JOIN` + `COUNT(Registration.id)` aggregation sorted by `starts_at ASC, id ASC`).
    - `GET /api/events/{id}` (owner-scoped single event fetch returning masked 404 per S5).
    - `PATCH /api/events/{id}` (partial event update with merged schedule validation and capacity floor check preventing capacity from dropping below registration count per D8).
    - `POST /api/events/{id}/open` and `POST /api/events/{id}/close` (idempotent status transitions).
    - `GET /api/events/{id}/registrations` (owner-scoped attendee list).
    - `POST /api/events/{id}/registrations/{rid}/resend` (resend attendee confirmation ticket with graceful Resend console fallback per S11 and D9).
  - **Frontend Views & API:**
    - `frontend/src/api/events.ts`: Fully typed client wrappers for all WS4 endpoints.
    - `frontend/src/routes/CreateEventPage.tsx`: Event creation form at `/events/new` with validation and dashboard redirect.
    - `frontend/src/routes/EventAttendeesPage.tsx`: Attendee list at `/events/:eventId/attendees` displaying attendee name, email, contact, check-in status, and Resend Ticket action.
    - `frontend/src/routes/DashboardPage.tsx`: Event cards with live Open/Close toggle and View Attendees navigation.
- Anonymous Public Event Discovery & Transactional Attendee Registration (WS5):
  - **Backend API, Service & Repository:**
    - `GET /api/public/events/{slug}` (anonymous public event view returning `200 PublicEventOut` with minimal public projection and registered counts, strictly excluding `id`, `organizer_id`, and `qr_token`).
    - `POST /api/public/events/{slug}/registrations` (transactional registration returning `201 RegistrationReceipt` with `email_status = "pending"` and zero QR disclosure).
    - Strict check ordering: duplicate email check (`409 already_registered`) evaluated before `closed` (`409 event_closed`) and before `full` (`409 event_full`).
    - Transactional capacity enforcement with `SELECT ... FOR UPDATE` row locks (D5) and `db.begin_nested()` savepoint race handling mapping `(event_id, email)` integrity collisions to `409 already_registered`.
    - Exact Python string equality on slug lookups (`row[0] == raw_slug` / `event.slug == raw_slug`) neutralizing MySQL `utf8mb4_0900_ai_ci` case-insensitivity (D11).
    - Pure input normalization via Pydantic `mode="before"` validators (`RegistrationCreate` with `extra="forbid"`, 255/64 bounds, string-only contact numbers, and simple email regex).
  - **Frontend Views & API:**
    - `frontend/src/api/public.ts`: Fully typed client wrappers (`getPublicEvent`, `registerAttendee`) with no `token` and zero `any`.
    - `frontend/src/components/PublicShell.tsx`: Dedicated anonymous shell rendering brand logo and footer without organizer nav or auth controls (S1, Axiom 6).
    - `frontend/src/routes/PublicEventPage.tsx`: Public view mounted at `/e/:slug` rendering event details, disabled submit button and notices for closed/full events, client-side validation, clean confirmation receipt, and distinct messages for 409 codes.

All architectural, security, and data-integrity rules in [specs/constitution.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/constitution.md) (including Axioms 1, 2, 3, 5, 6, 7, 8; S1, S2, S3, S4, S5, S6, S8, S9, S10, S11, S12; D1, D2, D3, D4, D5, D7, D8, D9, D10, D11; §5 status codes) are strictly satisfied.

---

## 2. Implementation Inventory

### Governance & Specifications
- [specs/feature/2026-11-26-ws1-foundation/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-ws1-foundation/) — WS1 Foundation suite.
- [specs/feature/2026-11-26-landing-page-ui/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-26-landing-page-ui/) — Landing Page UI suite.
- [specs/feature/2026-11-27-ws2-data-layer/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-ws2-data-layer/) — WS2 Data Layer suite.
- [specs/feature/2026-11-27-ws3-auth/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-ws3-auth/) — WS3 Auth suite.
- [specs/feature/2026-11-27-app-shell-dashboard/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-app-shell-dashboard/) — App Shell & Dashboard suite.
- [specs/feature/2026-11-27-ws4-organizer-events/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-ws4-organizer-events/) — WS4 Organizer Events suite.
- [specs/feature/2026-11-27-ws5-public-registration/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-ws5-public-registration/) — WS5 Public Registration suite.

### Repository Root
- [.gitignore](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/.gitignore) — Comprehensive ignores for `.env`, virtualenvs, build artifacts, test caches, node_modules, and `backend/secrets/`.
- [.npmrc](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/.npmrc) — Pinned exact dependency installations (`save-exact=true`).
- [README.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/README.md) — Comprehensive developer setup and onboarding guide.

### Backend (`backend/`)
- [backend/requirements.txt](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/requirements.txt) — Pinned runtime dependencies (`fastapi`, `uvicorn`, `pydantic`, `pydantic-settings`, `sqlalchemy`, `alembic`, `pymysql`, `firebase-admin`).
- [backend/requirements-dev.txt](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/requirements-dev.txt) — Development and testing dependencies (`pytest`, `httpx`).
- [backend/pyproject.toml](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/pyproject.toml) — Pytest configuration.
- [backend/.env.example](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/.env.example) — Complete configuration template covering all §8 env variables.
- [backend/app/main.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/main.py) — Application factory `create_app()`, CORS middleware registration, error handlers, and `/api` router mounts (`auth.router`, `events.router`, `public.router`).
- [backend/app/core/config.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/config.py) — `Settings` class with CORS validation, `firebase_service_account_json`, `organizer_allowlist`, `resend_api_key`, and `resend_from`.
- [backend/app/core/firebase.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/firebase.py) — Lazy singleton `get_firebase_app()` and `verify_firebase_token()`.
- [backend/app/core/auth.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/auth.py) — Pure `check_allowlist()` function and shared `get_current_organizer` dependency.
- [backend/app/core/slug.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/slug.py) — Pure 8-character base62 slug generator (`generate_slug`).
- [backend/app/core/validation.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/validation.py) — Pure `normalize_event_slug` and `normalize_public_registration_fields` helpers.
- [backend/app/core/email.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/email.py) — Ticket email delivery helper with graceful console fallback (`email_status = "skipped"`).
- [backend/app/core/errors.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/errors.py) — Pure `DomainError` representation.
- [backend/app/schemas/event.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/schemas/event.py) — Event and registration Pydantic schemas (`EventCreate`, `EventUpdate`, `EventOut`, `EventSummary`, `AttendeeOut`, `ResendOut`).
- [backend/app/schemas/registration.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/schemas/registration.py) — Public registration schemas (`PublicEventOut`, `RegistrationCreate`, `RegistrationReceipt`).
- [backend/app/repositories/events.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/repositories/events.py) — Owner-scoped event and registration SQL data access layer.
- [backend/app/repositories/public.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/repositories/public.py) — Public event lookup, row lock (`FOR UPDATE`), registration count, duplicate lookup, and insert SQL statements.
- [backend/app/services/events.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/services/events.py) — Business logic for event CRUD, collision retries, capacity floor validation, and ticket resend.
- [backend/app/services/registration.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/services/registration.py) — Transactional public event lookup and attendee registration service.
- [backend/app/api/auth.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/auth.py) — `GET /api/auth/me` endpoint.
- [backend/app/api/events.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/events.py) — Full organizer event routes (`POST/GET /api/events`, `GET/PATCH /api/events/{id}`, `POST /api/events/{id}/open|close`, `GET /api/events/{id}/registrations`, `POST /api/events/{id}/registrations/{rid}/resend`).
- [backend/app/api/public.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/public.py) — Anonymous public event routes (`GET /api/public/events/{slug}`, `POST /api/public/events/{slug}/registrations`).
- [backend/app/api/health.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/health.py) — Dependency-free `GET /health` endpoint.
- [backend/app/api/errors.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/errors.py) — Uniform `{code, message}` error handler with complete code-to-HTTP mapping (`event_closed: 409`, `event_full: 409`, `already_registered: 409`, `internal_error: 500`, etc.).
- [backend/app/db/base.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/db/base.py) & [backend/app/db/session.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/db/session.py) — SQLAlchemy base, engine, and session provider.
- [backend/app/models/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/models/) — `Organizer`, `Event`, `Registration` declarative models.
- [backend/migrations/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/migrations/) — Alembic config and `001_initial_schema.py`.
- [backend/tests/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/tests/) — Unit and integration tests (175 passing backend tests across all modules).

### Frontend (`frontend/`)
- [frontend/package.json](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/package.json) — React 19, TypeScript, Vite, React Router, Vitest, ESLint, Firebase JS SDK (`13.4.0`).
- [frontend/.env.example](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/.env.example) — Documents `VITE_API_BASE_URL` and `VITE_FIREBASE_*` configuration.
- [frontend/src/App.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/App.tsx) — Router mounting `LandingPage` (`/`), `LoginPage` (`/login`), protected `DashboardPage` (`/events`), protected `CreateEventPage` (`/events/new`), protected `EventAttendeesPage` (`/events/:eventId/attendees`), public `PublicEventPage` (`/e/:slug`), and `*`.
- [frontend/src/index.css](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/index.css) — Vanilla CSS rules for shell, navigation, dashboard, create event form, attendee tables, and public event view.
- [frontend/src/components/HeroOverride.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/HeroOverride.tsx) — Single-CTA hero (`View the app`) targeting `/events` or `/login?next=/events`.
- [frontend/src/components/AppShell.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/AppShell.tsx) — Shared organizer navigation shell (`Seminar Hub` left, `Home`/`Events` centered, `Sign in` vs organizer email + `Sign Out` right).
- [frontend/src/components/PublicShell.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/PublicShell.tsx) — Dedicated anonymous shell for attendees with brand header and footer, completely isolated from auth chrome.
- [frontend/src/routes/DashboardPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/DashboardPage.tsx) — Organizer dashboard with owner-scoped event cards, Open/Close status toggle actions, and View Attendees navigation.
- [frontend/src/routes/CreateEventPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/CreateEventPage.tsx) — Event creation form (`title`, `description`, `location`, `starts_at`, `ends_at`, `capacity`) with client validation and redirect to `/events`.
- [frontend/src/routes/EventAttendeesPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/EventAttendeesPage.tsx) — Attendee roster page showing full name, email, contact, check-in status, email status badge, and Resend Ticket trigger.
- [frontend/src/routes/PublicEventPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/PublicEventPage.tsx) — Public event details and registration form at `/e/:slug`.
- [frontend/src/routes/LoginPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/LoginPage.tsx) — Organizer login page with Google popup, allowlist 403 error feedback, `resolveReturnPath`, and authenticated redirect guard.
- [frontend/src/routes/LandingPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/LandingPage.tsx) & [frontend/src/routes/PlaceholderPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/PlaceholderPage.tsx) — Public landing and placeholder routes.
- [frontend/src/api/events.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/events.ts) — Typed API functions for organizer event CRUD, status toggling, attendee listing, and ticket resend.
- [frontend/src/api/public.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/public.ts) — Typed API functions for public event lookup (`getPublicEvent`) and attendee registration (`registerAttendee`).
- [frontend/src/lib/firebase.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/firebase.ts) — Client Firebase App and Auth initialization.
- [frontend/src/context/AuthContext.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/context/AuthContext.tsx) — `AuthProvider` and `useAuth()` hook with memory-only token storage (S4).
- [frontend/src/components/ProtectedRoute.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/ProtectedRoute.tsx) — Route protection wrapper redirecting unauthenticated users to `/login?next=...`.
- [frontend/src/api/client.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/client.ts) & [frontend/src/lib/apiClient.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/apiClient.ts) — Typed API fetch wrapper with Bearer token injection.
- Frontend tests: [public.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/public.test.ts), [PublicShell.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/PublicShell.test.tsx), [PublicEventPage.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/PublicEventPage.test.tsx), [events.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/events.test.ts), [CreateEventPage.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/CreateEventPage.test.tsx), [EventAttendeesPage.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/EventAttendeesPage.test.tsx), [dashboard.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/dashboard.test.ts), [hero.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/hero.test.ts), [nav.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/nav.test.ts), [redirect.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/redirect.test.ts), [client.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/client.test.ts), [apiClient.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/apiClient.test.ts), [routes.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/routes.test.ts), [AuthContext.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/context/AuthContext.test.tsx) (85 passing Vitest tests across 14 test files).

---

## 3. Architectural & Design Decisions

1. **Server-Side Token Verification & Allowlist Enforcement:**
   - Identity is determined strictly by verifying Firebase ID tokens server-side via `firebase-admin` (S2, S3).
   - Only Google-verified email addresses are accepted (`email_verified is True`).
   - Emails are trimmed and lowercased before allowlist check (S12). Rejection returns 403 `organizer_not_allowed` per amended constitution §5.
2. **In-Memory Token Discipline:**
   - ID tokens are stored exclusively in React state / memory (S4), never in `localStorage` or `sessionStorage`.
3. **Protected Route Redirection & Login Return-Path Guard:**
   - Organizer routes (`/events`, `/events/new`, `/events/:eventId/attendees`) redirect unauthenticated visitors to `/login?next=...`. `resolveReturnPath` validates internal paths (defaulting unsafe or `/login` paths to `/events`), and `LoginPage` redirects already-authenticated organizers with `replace: true` so browser back-navigation never strands users on `/login`.
4. **Owner-Scoped Resource Access & Masked 404s (S5):**
   - All organizer event queries filter by `organizer_id = current_organizer.id`.
   - Accessing an event or attendee registration belonging to another organizer returns HTTP 404 (`event_not_found`, `registration_not_found`), never 403, preventing resource enumeration across organizers.
5. **Base62 Slug Generation & Collision Handling (D11):**
   - Slugs are 8 characters generated from a uniform base62 alphabet (`[A-Za-z0-9]`).
   - `create_event` retries up to 10 times in case of a slug collision before raising 500 `slug_generation_failed`.
6. **SQL-Level Aggregation for Event Counts:**
   - `EventRepository.list_events_with_count` and `get_event_with_count` perform a `LEFT OUTER JOIN` between `events` and `registrations` with `COUNT(Registration.id)`, grouped by `Event.id` and sorted by `Event.starts_at.asc(), Event.id.asc()`.
7. **Schedule & Capacity Floor Validations (D8):**
   - Merged schedule validation on partial `PATCH`: if only one boundary timestamp is provided, it is merged with the existing event record to guarantee `starts_at < ends_at`.
   - Capacity floor rule: if `capacity` is modified, it cannot be less than the current count of registrations (`registered_count`), returning HTTP 409 `capacity_below_registration_count`.
8. **Resend Email Console Fallback Seam (S11, D9):**
   - In development/local environments where `RESEND_API_KEY` is missing, blank, or placeholder (`re_placeholder*`), `send_ticket_email` logs the email details to console and records `email_status = "skipped"` without throwing or failing DB transactions.
9. **Anonymous Public Endpoints & Pure Input Normalization (S1, S3, S12):**
   - Public event lookup (`GET /api/public/events/{slug}`) and attendee registration (`POST /api/public/events/{slug}/registrations`) operate strictly without auth dependencies.
   - Event identity is resolved exclusively from the path slug (S3).
   - `RegistrationCreate` uses `ConfigDict(extra="forbid")`, 255/64 column bounds, and `model_validator(mode="before")` normalization so whitespace-only fields, extra fields (`organizer_id`, `qr_token`), and bad emails cleanly raise `422 validation_error`.
10. **Exact-Case Slug Matching (D11):**
    - MySQL's default `utf8mb4_0900_ai_ci` collation performs case-insensitive comparisons. In both `get_public_event_with_count` and `lock_event_for_registration`, exact Python equality (`row[0] == raw_slug` and `event.slug == raw_slug`) is asserted after the indexed lookup, guaranteeing that mixed-case mismatches (e.g. `K7f2q9ab` vs `k7f2q9ab`) return `404 event_not_found`.
11. **Transactional Capacity Check & Savepoint Race Handling (D5, D3, Axiom 4):**
    - `register_attendee` executes inside a single transaction with an event row lock (`SELECT ... FOR UPDATE`).
    - Failure checks are ordered strictly: `duplicate email` (`409 already_registered`) -> `event closed` (`409 event_closed`) -> `event full` (`409 event_full`).
    - The insert runs inside a nested savepoint (`with db.begin_nested():`). If an `IntegrityError` occurs due to a concurrent duplicate email, it is mapped to `409 already_registered`; a `qr_token` collision maps to `500 internal_error`.
12. **Autobegin Session Discipline:**
    - To remain compatible with SQLAlchemy 2.x autobegun sessions in production and test fixtures, `services/registration.py` never calls `Session.begin()`. It uses `try / db.commit() / db.refresh() / except / db.rollback()`, ensuring no `InvalidRequestError` is thrown on active transactions.
13. **Anonymous Public Shell Isolation (S1, Axiom 6):**
    - `/e/:slug` is wrapped in `PublicShell`, completely independent of `AppShell`, `useAuth`, and organizer navigation. No `Sign in`, organizer email, or `Sign Out` buttons appear on public attendee pages.

---

## 4. Verification & Test Evidence

### Backend Pytest Suite
Ran `.venv\Scripts\python -m pytest` from `backend/`:
```text
collected 176 items

tests\test_alembic_config.py ..                                          [  1%]
tests\test_auth_api.py ........                                          [  5%]
tests\test_auth_unit.py ......                                           [  9%]
tests\test_cors.py ...                                                   [ 10%]
tests\test_db_guard.py ..........                                        [ 16%]
tests\test_db_integration.py ..........                                  [ 22%]
tests\test_email_fallback.py ...                                         [ 23%]
tests\test_errors.py ........                                            [ 28%]
tests\test_event_schemas.py .......                                      [ 32%]
tests\test_events_api.py .....                                           [ 35%]
tests\test_events_repository.py ..                                       [ 36%]
tests\test_events_service.py ...                                         [ 38%]
tests\test_health.py .                                                   [ 38%]
tests\test_migrations.py ...                                             [ 40%]
tests\test_models.py ...............................                     [ 57%]
tests\test_public_api.py ..........                                      [ 63%]
tests\test_public_repository.py .......                                  [ 67%]
tests\test_registration_service.py ........s                             [ 72%]
tests\test_settings.py ...........                                       [ 78%]
tests\test_slug.py ...                                                   [ 80%]
tests\test_validation.py ..................................              [100%]

================== 175 passed, 1 skipped, 1 warning in 3.21s ==================
```

### Frontend Test & Build Suite
Ran `npm.cmd --prefix frontend run test`, `npm.cmd --prefix frontend run lint`, and `npm.cmd --prefix frontend run build`:
```text
Test Files  14 passed (14)
     Tests  85 passed (85)

eslint . -> clean (0 errors, 0 warnings)
tsc -b && vite build -> production build clean (0 errors)
dist/assets/index-CeOC8LS_.css    5.94 kB │ gzip:   1.52 kB
dist/assets/index-pUNWf8sw.js   386.38 kB │ gzip: 118.24 kB
✓ built in 355ms
```

---

## 5. Operational Runbook

### Backend Setup & Execution
```powershell
cd backend
uv venv --python 3.14 .venv
uv pip install -r requirements-dev.txt --python .venv
Copy-Item .env.example .env
.venv\Scripts\python -m pytest
.venv\Scripts\python -m uvicorn app.main:app --reload
```

### Frontend Setup & Execution
```powershell
cd frontend
npm.cmd install
Copy-Item .env.example .env
npm.cmd run test
npm.cmd run lint
npm.cmd run build
npm.cmd run dev
```

---

## 6. Known Limitations & Next Workstream Handoff (WS6: QR & Email)

- **WS5 Scope Boundaries:**
  - `POST /api/public/events/{slug}/registrations` persists a UUID4 `qr_token` and leaves `email_status = "pending"`.
  - Attendee receipt displays registration confirmation without disclosing the QR token (S6).
- **Next Up — WS6 (QR Generation & Ticket Email):**
  - Dependency additions to `requirements.txt`: `qrcode==8.2`, `Pillow==13.0.0`, `resend==2.55.0`.
  - Settings exposure: `APP_BASE_URL` and `UPLOAD_DIR` (with local default to avoid breaking `conftest.py` test fixtures).
  - Pure QR PNG generator at `/static/qrcodes/{qr_token}.png` with static file serving (`StaticFiles(check_dir=False)`).
  - Background ticket delivery service (`deliver_ticket` / `deliver_by_registration_id`) triggered post-commit from public registration endpoint.
  - HTML email composition with inline CID (`<img src="cid:qrcode">`) and static URL fallback link.
  - Integration with organizer resend endpoint (`POST /api/events/{id}/registrations/{rid}/resend`).
