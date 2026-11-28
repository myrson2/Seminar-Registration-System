# Project Context & Living Record — Seminar Registration System

**Last Updated:** 2026-11-28
**Milestone:** M1 — Milestone 1 (Local Demo — Completed & Verified)

---

## 1. Executive Summary

Milestone 1 Workstream 1 (WS1 Foundation), the **Landing Page UI** feature, **Workstream 2 (WS2: Data Layer)**, **Workstream 3 (WS3: Auth - Organizer Google Login & Allowlist)**, the **App Shell & Dashboard** feature (`2026-11-27-app-shell-dashboard`), **Workstream 4 (WS4: Organizer Events - `2026-11-27-ws4-organizer-events`)**, **Workstream 5 (WS5: Public Registration - `2026-11-27-ws5-public-registration`)**, **Workstream 6 (WS6: QR & Email - `2026-11-27-ws6-qr-email`)**, **Workstream 7 (WS7: Check-in - `2026-11-28-ws7-check-in`)**, and **Workstream 8 (WS8: Quality & Verification - `2026-11-28-ws8-quality-verification`)** have all been completely implemented, verified, and audited. Milestone 1 is fully finished. The repository features:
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
- Anonymous Public Event Discovery & Transactional Attendee Registration (WS5):
  - **Backend API, Service & Repository:**
    - `GET /api/public/events/{slug}` (anonymous public event view returning `200 PublicEventOut` with minimal public projection and registered counts, strictly excluding `id`, `organizer_id`, and `qr_token`).
    - `POST /api/public/events/{slug}/registrations` (transactional registration returning `201 RegistrationReceipt` with `email_status = "pending"` and zero QR disclosure).
    - Strict check ordering: duplicate email check (`409 already_registered`) evaluated before `closed` (`409 event_closed`) and before `full` (`409 event_full`).
    - Transactional capacity enforcement with `SELECT ... FOR UPDATE` row locks (D5) and `db.begin_nested()` savepoint race handling mapping `(event_id, email)` integrity collisions to `409 already_registered`.
    - Exact Python string equality on slug lookups (`row[0] == raw_slug` / `event.slug == raw_slug`) neutralizing MySQL `utf8mb4_0900_ai_ci` case-insensitivity (D11).
    - Pure input normalization via Pydantic `mode="before"` validators (`RegistrationCreate` with `extra="forbid"`, 255/64 bounds, string-only contact numbers, and simple email regex).
- QR PNG Generation, Static Serving & Asynchronous Ticket Delivery (WS6):
  - **QR Core & Pure PNG Generation:**
    - Canonical lowercase UUID4 token validation (`is_uuid4_token`) rejecting upper case, UUIDv1, traversal, and whitespace.
    - Pure filesystem path generation (`qr_file_path`) and on-demand directory creation with idempotent reuse (`ensure_qr_png`).
  - **Static Asset Serving:**
    - `QRStaticFiles(StaticFiles)` mounted at `/static/qrcodes` with an `async def check_config()` override returning `404 not_found` when the upload directory does not exist yet (avoiding `500` before first generation).
    - `frontend/vite.config.ts` dev proxy mapping `/static` to `http://127.0.0.1:8000` so `APP_BASE_URL` (`http://127.0.0.1:5173`) serves both frontend routes and static QR images locally without touching React components.
  - **Email Composition & Resend Gateway:**
    - HTML ticket email composition (`build_ticket_email`) with escaped attendee name, title, location, local naive dates, `<img src="cid:qrcode">`, and normalized static URL fallback (`href` escaped with `quote=True`, no double slash).
    - `ResendEmailGateway` wrapping Resend SDK and base64 CID attachment with `content_id = "qrcode"`.
  - **Delivery Orchestration & Resend Endpoint Reuse:**
    - Post-commit FastAPI `BackgroundTasks` on `POST /api/public/events/{slug}/registrations` calling `ticket_delivery.deliver_by_registration_id` with request-injected `session_factory` and `settings`.
    - `ticket_delivery.deliver_ticket` handling placeholder/missing keys (`email_status = "skipped"` with console note) and gateway exceptions (`email_status = "failed"` with exception type logged) without rolling back registrations.
    - Post-`201` background wrapper guarding against unexpected exceptions, logging `type(exc).__name__` only, and best-effort setting status to `failed`.
    - `POST /api/events/{id}/registrations/{rid}/resend` refactored to delegate to `ticket_delivery.deliver_ticket` after owner checks, returning recomputed status.
- Idempotent Organizer Check-in & Result Matrix (WS7):
  - **Backend Schemas, Error Mapping & API:**
    - `POST /api/events/{event_id}/check-in` protected endpoint requiring organizer Google Firebase token (S1, S2, S3).
    - `CheckInRequest` with strict canonical lowercase UUID4 validation (`is_uuid4_token`) and `extra="forbid"`.
    - `CheckInResult` with `result: Literal["checked_in", "already_checked_in"]`, `checked_in_at`, and `attendee: CheckInAttendee` (strictly omitting `qr_token`).
    - Standardized error mapping: `wrong_event` (`409`), `not_found` (`404`), `event_not_found` (`404`), `invalid_token` (`401` reserved for auth).
  - **Atomic Claim Repository & Ownership Service:**
    - `claim_check_in` executing conditional `UPDATE registrations SET checked_in_at = :now WHERE id = :id AND checked_in_at IS NULL` with `synchronize_session=False` and `rowcount` inspection (D6).
    - Pre-commit attendee scalar extraction (`reg_id`, `full_name`, `email`, `existing_checked_in_at`) avoiding post-commit lazy-load SELECTs.
    - Naive second-precision `now` normalization (`.replace(microsecond=0)`) matching MySQL 8 `DATETIME` 0-fractional precision (D10).
    - `get_owned_event` enforced before token lookup to mask non-owned events as 404 (`event_not_found`) per S5.
    - Check-in allowed on closed events.
  - **Frontend Page & Route Registry:**
    - Protected `/events/:eventId/check-in` route in `AppShell` with mount-time event header load via `loadCheckInEvent` (with `initialEvent` prop for SSR tests).
    - Token input form trimming scanner input and clearing input field on submission.
    - Clear result cards displaying `checked_in` or `already_checked_in` badges, attendee name, email, and formatted timestamp with zero `qr_token` exposure.
    - Human-readable error mapping (`This ticket belongs to a different event`, `Ticket not found`, `Invalid QR token`, `Event not found`, `Authentication required. Please sign in again.`).
    - Route registry expanded to 7 routes (`ROUTES.CHECK_IN`) and Check-in link added beside View Attendees on Dashboard event cards.

All architectural, security, and data-integrity rules in [specs/constitution.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/constitution.md) (including Axioms 1–8; S1–S6, S8–S12; D1–D5, D7–D11; §5 status codes) are strictly satisfied.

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
- [specs/feature/2026-11-27-ws6-qr-email/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-27-ws6-qr-email/) — WS6 QR & Email suite.
- [specs/feature/2026-11-28-ws7-check-in/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-28-ws7-check-in/) — WS7 Check-in suite.
- [specs/feature/2026-11-28-ws8-quality-verification/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/feature/2026-11-28-ws8-quality-verification/) — WS8 Quality Verification suite.
- [specs/verification/ws8-evidence.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/specs/verification/ws8-evidence.md) — M1 Consolidated Verification Evidence Record.

### Repository Root
- [.gitignore](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/.gitignore) — Comprehensive ignores for `.env`, virtualenvs, build artifacts, test caches, node_modules, `credentials/`, `backend/credentials/`, and `backend/secrets/`.
- [scripts/verify-secrets.ps1](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/scripts/verify-secrets.ps1) — PowerShell 5.1 secret hygiene scanner (tracked and untracked non-ignored file scans without secret echo).
- [.npmrc](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/.npmrc) — Pinned exact dependency installations (`save-exact=true`).
- [README.md](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/README.md) — Comprehensive developer setup and onboarding guide.

### Backend (`backend/`)
- [backend/pyproject.toml](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/pyproject.toml) — Pytest configuration with registered `critical: M1 critical invariant gate` marker.
- [backend/tests/test_ws8_gate.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/tests/test_ws8_gate.py) — Critical marker meta-gate, AST node inspector, and secret scanner check.
- [backend/tests/test_fresh_migration.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/tests/test_fresh_migration.py) — Guarded fresh MySQL 8 migration and constraint test (`assert_test_database_url`, `alembic upgrade head` `001`, FK cascade, uniques, check constraint, and exact-case slug).
- [backend/requirements.txt](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/requirements.txt) — Pinned runtime dependencies (`fastapi`, `uvicorn`, `pydantic`, `pydantic-settings`, `sqlalchemy`, `alembic`, `pymysql`, `firebase-admin`, `qrcode`, `Pillow`, `resend`).
- [backend/requirements-dev.txt](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/requirements-dev.txt) — Development and testing dependencies (`pytest`, `httpx`).
- [backend/pyproject.toml](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/pyproject.toml) — Pytest configuration.
- [backend/.env.example](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/.env.example) — Complete configuration template covering all §8 env variables including `APP_BASE_URL` and `UPLOAD_DIR`.
- [backend/app/main.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/main.py) — Application factory `create_app()`, CORS middleware registration, static file serving (`QRStaticFiles` at `/static/qrcodes`), error handlers, and `/api` router mounts.
- [backend/app/core/config.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/config.py) — `Settings` class with CORS validation, `app_base_url`, `upload_dir`, `firebase_service_account_json`, `organizer_allowlist`, `resend_api_key`, and `resend_from`.
- [backend/app/core/qr.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/qr.py) — Canonical UUID4 token validation (`is_uuid4_token`), file path mapping (`qr_file_path`), and on-demand PNG creation (`ensure_qr_png`).
- [backend/app/core/email.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/email.py) — Ticket HTML email builder (`build_ticket_email`) with inline CID (`cid:qrcode`) and static link fallback.
- [backend/app/gateways/resend.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/gateways/resend.py) — Resend SDK integration gateway (`ResendEmailGateway`).
- [backend/app/repositories/tickets.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/repositories/tickets.py) — Data access queries for registration retrieval, event lookup, and email status mutation.
- [backend/app/repositories/check_in.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/repositories/check_in.py) — Atomic check-in conditional update query (`claim_check_in`) and token lookup (`get_registration_by_token`).
- [backend/app/services/ticket_delivery.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/services/ticket_delivery.py) — Ticket delivery orchestration (`deliver_ticket`) and background runner (`deliver_by_registration_id`).
- [backend/app/services/check_in.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/services/check_in.py) — Check-in business service enforcing ownership-first, microsecond normalization, pre-commit scalar capture, and result matrix.
- [backend/app/core/firebase.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/firebase.py) — Lazy singleton `get_firebase_app()` and `verify_firebase_token()`.
- [backend/app/core/auth.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/auth.py) — Pure `check_allowlist()` function and shared `get_current_organizer` dependency.
- [backend/app/core/slug.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/slug.py) — Pure 8-character base62 slug generator (`generate_slug`).
- [backend/app/core/validation.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/validation.py) — Pure `normalize_event_slug` and `normalize_public_registration_fields` helpers.
- [backend/app/core/errors.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/core/errors.py) — Pure `DomainError` representation.
- [backend/app/schemas/event.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/schemas/event.py) — Event and registration Pydantic schemas (`EventCreate`, `EventUpdate`, `EventOut`, `EventSummary`, `AttendeeOut`, `ResendOut`).
- [backend/app/schemas/registration.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/schemas/registration.py) — Public registration schemas (`PublicEventOut`, `RegistrationCreate`, `RegistrationReceipt`).
- [backend/app/schemas/check_in.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/schemas/check_in.py) — Check-in schemas (`CheckInRequest`, `CheckInAttendee`, `CheckInResult`).
- [backend/app/repositories/events.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/repositories/events.py) — Owner-scoped event and registration SQL data access layer.
- [backend/app/repositories/public.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/repositories/public.py) — Public event lookup, row lock (`FOR UPDATE`), registration count, duplicate lookup, and insert SQL statements.
- [backend/app/services/events.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/services/events.py) — Business logic for event CRUD, collision retries, capacity floor validation, and ticket resend delegation.
- [backend/app/services/registration.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/services/registration.py) — Transactional public event lookup and attendee registration service.
- [backend/app/api/auth.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/auth.py) — `GET /api/auth/me` endpoint.
- [backend/app/api/events.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/events.py) — Full organizer event routes (`POST/GET /api/events`, `GET/PATCH /api/events/{id}`, `POST /api/events/{id}/open|close`, `GET /api/events/{id}/registrations`, `POST /api/events/{id}/registrations/{rid}/resend`, `POST /api/events/{id}/check-in`).
- [backend/app/api/public.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/public.py) — Anonymous public event routes (`GET /api/public/events/{slug}`, `POST /api/public/events/{slug}/registrations`).
- [backend/app/api/health.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/health.py) — Dependency-free `GET /health` endpoint.
- [backend/app/api/errors.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/api/errors.py) — Uniform `{code, message}` error handler with complete code-to-HTTP mapping (`wrong_event`: 409, `not_found`: 404).
- [backend/app/db/base.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/db/base.py) & [backend/app/db/session.py](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/db/session.py) — SQLAlchemy base, engine, and session provider.
- [backend/app/models/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/app/models/) — `Organizer`, `Event`, `Registration` declarative models.
- [backend/migrations/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/migrations/) — Alembic config and `001_initial_schema.py`.
- [backend/tests/](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/backend/tests/) — Unit and integration tests (221 passing backend tests across 20 test modules).

### Frontend (`frontend/`)
- [frontend/package.json](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/package.json) — React 19, TypeScript, Vite, React Router, Vitest, ESLint, Firebase JS SDK (`13.4.0`).
- [frontend/.env.example](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/.env.example) — Documents `VITE_API_BASE_URL` and `VITE_FIREBASE_*` configuration.
- [frontend/src/App.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/App.tsx) — Router mounting `LandingPage` (`/`), `LoginPage` (`/login`), protected `DashboardPage` (`/events`), protected `CreateEventPage` (`/events/new`), protected `EventAttendeesPage` (`/events/:eventId/attendees`), protected `CheckInPage` (`/events/:eventId/check-in`), public `PublicEventPage` (`/e/:slug`), and `*`.
- [frontend/src/index.css](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/index.css) — Vanilla CSS rules for shell, navigation, dashboard, create event form, attendee tables, check-in view, and public event view.
- [frontend/src/components/HeroOverride.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/HeroOverride.tsx) — Single-CTA hero (`View the app`) targeting `/events` or `/login?next=/events`.
- [frontend/src/components/AppShell.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/AppShell.tsx) — Shared organizer navigation shell (`Seminar Hub` left, `Home`/`Events` centered, `Sign in` vs organizer email + `Sign Out` right).
- [frontend/src/components/PublicShell.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/PublicShell.tsx) — Dedicated anonymous shell for attendees with brand header and footer, completely isolated from auth chrome.
- [frontend/src/routes/DashboardPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/DashboardPage.tsx) — Organizer dashboard with owner-scoped event cards, Open/Close status toggle actions, View Attendees navigation, and Check-in link.
- [frontend/src/routes/CreateEventPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/CreateEventPage.tsx) — Event creation form (`title`, `description`, `location`, `starts_at`, `ends_at`, `capacity`) with client validation and redirect to `/events`.
- [frontend/src/routes/EventAttendeesPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/EventAttendeesPage.tsx) — Attendee roster page showing full name, email, contact, check-in status, email status badge, and Resend Ticket trigger.
- [frontend/src/routes/CheckInPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/CheckInPage.tsx) — Organizer check-in interface with mount-time event header loading, ticket UUID input, scanner auto-clear, and result status badges.
- [frontend/src/routes/PublicEventPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/PublicEventPage.tsx) — Public event details and registration form at `/e/:slug`.
- [frontend/src/routes/LoginPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/LoginPage.tsx) — Organizer login page with Google popup, allowlist 403 error feedback, `resolveReturnPath`, and authenticated redirect guard.
- [frontend/src/routes/LandingPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/LandingPage.tsx) & [frontend/src/routes/PlaceholderPage.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/PlaceholderPage.tsx) — Public landing and placeholder routes.
- [frontend/src/api/events.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/events.ts) — Typed API functions for organizer event CRUD, status toggling, attendee listing, ticket resend, and check-in (`checkInAttendee`).
- [frontend/src/api/public.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/public.ts) — Typed API functions for public event lookup (`getPublicEvent`) and attendee registration (`registerAttendee`).
- [frontend/src/lib/firebase.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/firebase.ts) — Client Firebase App and Auth initialization.
- [frontend/src/context/AuthContext.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/context/AuthContext.tsx) — `AuthProvider` and `useAuth()` hook with memory-only token storage (S4).
- [frontend/src/components/ProtectedRoute.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/ProtectedRoute.tsx) — Route protection wrapper redirecting unauthenticated users to `/login?next=...`.
- [frontend/src/api/client.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/client.ts) & [frontend/src/lib/apiClient.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/apiClient.ts) — Typed API fetch wrapper with Bearer token injection.
- Frontend tests: [CheckInPage.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/CheckInPage.test.tsx), [public.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/public.test.ts), [PublicShell.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/PublicShell.test.tsx), [PublicEventPage.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/PublicEventPage.test.tsx), [events.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/events.test.ts), [CreateEventPage.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/CreateEventPage.test.tsx), [EventAttendeesPage.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/EventAttendeesPage.test.tsx), [dashboard.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/dashboard.test.ts), [hero.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/hero.test.ts), [nav.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/components/nav.test.ts), [redirect.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/redirect.test.ts), [client.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/api/client.test.ts), [apiClient.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/lib/apiClient.test.ts), [routes.test.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/routes/routes.test.ts), [AuthContext.test.tsx](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/src/context/AuthContext.test.tsx) (97 passing Vitest tests across 15 test files).
- Frontend config: [frontend/vite.config.ts](file:///C:/Users/JoseMyrsonOBeros/Documents/Projects/Seminar-Registration-System/frontend/vite.config.ts) (`/static` dev server proxy to `:8000`).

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
14. **Atomic Conditional Check-In Claim (D6):**
    - `claim_check_in` executes `UPDATE registrations SET checked_in_at = :now WHERE id = :id AND checked_in_at IS NULL` with `synchronize_session=False`.
    - Single SQL write, inspecting `cursor.rowcount` (1 = `checked_in`, 0 = `already_checked_in`). Eliminates check-then-act concurrency race conditions entirely.
15. **Ownership-First Access Control & Masked 404s (S5):**
    - `check_in_attendee` verifies event ownership via `get_owned_event(organizer_id, event_id)` *before* checking token existence.
    - If an organizer attempts to check in against an event they do not own, or if the event does not exist, the API immediately returns `404 event_not_found`, masking non-owned event existence and preventing token fishing across organizers.
16. **Naive Second-Precision Timestamp Truncation (D10):**
    - MySQL 8 `DATETIME` stores zero fractional seconds by default.
    - `now` is truncated via `.replace(microsecond=0)` before the conditional update, ensuring exact byte-for-byte timestamp matching between the first claim and subsequent idempotent repeat scans. Any timezone-aware `datetime` is rejected with `ValueError`.
17. **Mount-Time Event Header Loading & Zero QR Token Disclosure (S4, S8):**
    - `CheckInPage.tsx` loads event details on mount (`loadCheckInEvent`) to display the event title and immediately surface `"Event not found"` for unauthorized/missing events or redirect on `401`.
    - `CheckInResult`, `CheckInAttendee`, API responses, client state, and DOM elements strictly omit `qr_token`, ensuring zero client-side disclosure of attendee QR tokens.
18. **Automated Verification Gates & Secret Hygiene (WS8):**
    - Critical Invariant Gate: Pinned 6 invariant tests marked with `@pytest.mark.critical`, verified via AST introspection in `test_ws8_gate.py` to prevent regression or marker drift.
    - Fresh MySQL 8 Migration Gate: `test_fresh_migration.py` guarantees guard rejection on production DB, pristine migration application to Alembic head `001`, FK cascades, constraints, exact-case slug lookup, and complete clean-up.
    - Zero Secret Disclosure & Git Hygiene: `scripts/verify-secrets.ps1` verifies `.gitignore` credentials exclusions and scans cached/untracked repository files for private keys, Google API keys, and Resend keys without echoing secret content. All tokens in logs and evidence records are strictly redacted (`…<last8>`).

---

## 4. Verification & Test Evidence

### Automated Gate Suite Summary
- **Critical Marker Gate:** `backend\.venv\Scripts\python -m pytest backend/tests -m critical` -> 6 passed (100% pass rate).
- **Full Backend Pytest Suite:** `cd backend && .venv\Scripts\python -m pytest` -> 228 passed, 1 skipped.
- **Alembic Schema Head:** `cd backend && .venv\Scripts\python -m alembic heads` -> `001 (head)`.
- **Frontend Vitest Suite:** `npm.cmd --prefix frontend run test` -> 15 test files passed, 97 tests passed.
- **Frontend Code Quality:** `npm.cmd --prefix frontend run lint` -> 0 errors, 0 warnings.
- **Frontend Production Build:** `npm.cmd --prefix frontend run build` -> Clean bundle emitted without warnings.
- **Secret Scanner Gate:** `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` -> 0 violations across 200+ files.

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

### Milestone 1 Verification Suite
```powershell
# Run critical gate
backend\.venv\Scripts\python -m pytest backend/tests -m critical

# Run secret scanner
powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1

# Run frontend tests & build
npm.cmd --prefix frontend run test
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
```

---

## 6. Known Limitations & Next Workstream Handoff (Milestone 2 Handoff)

- **Milestone 1 Scope & Gates Completed:**
  - Full 8 workstreams (WS1–WS8) implemented, tested, and validated.
  - End-to-end attendee lifecycle proven on live FastAPI + MySQL stack: Organizer Event Creation -> Public Registration -> QR Code Generation & File Serving -> Background Resend Email Delivery -> Atomic Check-in Claim & Idempotent Verification.
  - Zero secret disclosure in evidence records, sanitized error handling, and robust database constraints verified.
- **Handoff to Milestone 2 (M2):**
  - **M2-1: Device Camera QR Scanning:** Implement HTML5 / WebRTC browser camera feed integration on `/events/:eventId/check-in` to scan printed/phone QR tickets directly into the input.
  - **M2-2: Production Deployment:** Containerization (Docker / Compose / Cloud Run) and CI/CD pipelines.
  - **M2-3: Rate Limiting & Abuse Prevention:** Redis/in-memory rate limiting on public registration and check-in endpoints.
  - **M2-4: Organizer Analytics & Export:** CSV attendee export and check-in velocity dashboard.
