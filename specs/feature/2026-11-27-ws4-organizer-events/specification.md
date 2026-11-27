# WS4 Organizer Events — Specification

**Feature folder:** `specs/feature/2026-11-27-ws4-organizer-events/`
**Milestone:** M1 — Workstream WS4 (Organizer Events)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Context & Motivation

WS1–WS3 delivered the API skeleton, relational models, migrations, and organizer authentication. [specs/roadmap.md](../../roadmap.md) defines WS4 as: create/list/get/update events, slug generation, open/close, capacity rules, attendee list, and resend email.

The frontend already has an App Shell dashboard that calls `GET /api/events` and a temporary 404 fallback marked "prior to WS4" in `frontend/src/routes/DashboardPage.tsx`. This feature supplies the owner-scoped backend contract and replaces the placeholder create-event route with a working form. Attendee registration, QR generation, and check-in remain WS5–WS7.

## 2. Approaches Considered & Decision

| Approach | Summary | Verdict |
|---|---|---|
| **A. Owner-scoped FastAPI resources + service/repository split + minimal React forms** | Routers own HTTP and schemas; services own rules/transactions; repositories own SQL with `organizer_id` filters; frontend consumes typed wrappers. | **SELECTED** — satisfies S2/S3/S5, Axiom 2, and `tech-stack.md` layer boundaries. |
| B. CRUD directly in routers with SQL inline | Faster to write, but mixes HTTP, business rules, and persistence. | Rejected — violates `tech-stack.md` layer boundaries and weakens ownership testing. |
| C. Client-side filtering of all events | Fetch every event and filter by organizer in React. | Rejected — violates S5/Axiom 6 and risks exposing other organizers' rows. |
| D. New Alembic revision for event columns | Add columns already present in `001_initial_schema.py`. | Rejected — no schema change is required (D7). |

## 3. Goals, Non-goals, Anti-goals

**Goals:**
- Implement FR-1…FR-10: error codes, schemas, slug generation, owner-scoped repository/service, API endpoints, attendee/resend endpoints, frontend wrappers/pages, and verification.
- Reuse the existing `events` and `registrations` tables; no migration.
- Remove the dashboard's temporary 404 fallback.

**Non-goals:**
- Public registration form, capacity transaction, duplicate handling (WS5).
- QR PNG generation, Resend HTML/CID delivery, `email_status` pipeline (WS6).
- Check-in page and atomic check-in (WS7).
- Timezone conversion, attendee accounts, cancellation, waitlists, payments, analytics.

**Anti-goals:**
- Reading organizer identity from body/query/headers (S3).
- Fetching rows before applying `organizer_id` filters (S5/Axiom 2).
- Returning `403` or distinct messages for non-owned resources (S5).
- Storing tokens or secrets in DB/git/logs (S4).
- `any` at API boundaries, raw SQL interpolation, or commits by tasks.

## 4. User Stories

- **US-1** GIVEN an allowed organizer, WHEN they create an event with title, location, schedule, and capacity, THEN they receive `201` with a server-generated 8-character slug and shareable `/e/{slug}` path.
- **US-2** GIVEN an organizer with events, WHEN they open `/events`, THEN they see only their own events with status and `registered_count/capacity`.
- **US-3** GIVEN an organizer editing capacity, WHEN the new capacity is below the current registration count, THEN the API returns `409 capacity_below_registration_count`.
- **US-4** GIVEN an owned event, WHEN the organizer opens or closes it, THEN the endpoint is idempotent and returns the updated event with `200`.
- **US-5** GIVEN an owned event with registrations, WHEN the organizer views attendees or resends a ticket, THEN they see only that event's attendees and the `email_status` result without exposing stack traces.

## 5. Functional Requirements

- **FR-1 Error registration.** Extend `STATUS_BY_CODE`: `validation_error` → `422`, `event_not_found` → `404`, `registration_not_found` → `404`, `capacity_below_registration_count` → `409`, `slug_generation_failed` → `500`. `RequestValidationError` and service-level partial-update failures both emit `422 validation_error`.
- **FR-2 Schemas.** Add `EventCreate`, `EventUpdate`, `EventOut`, `EventSummary`, `AttendeeOut`, `ResendOut` in `app/schemas/event.py`. Require `capacity > 0`, naive datetimes (D10), and `starts_at < ends_at`. `EventUpdate` is partial, so the service validates `(new_starts_at or event.starts_at) < (new_ends_at or event.ends_at)` against the persisted row and raises `422 validation_error` when violated. Contact numbers remain strings (S12).
- **FR-3 Slug generation.** Pure `generate_slug(rng, length=8)` using base62 (`A-Z`, `a-z`, `0-9`). Service retries up to 10 times on unique collision; exhaustion raises `slug_generation_failed` (D11).
- **FR-4 Owner-scoped repository.** All queries filter `events.organizer_id == organizer.id` in SQL before hydration. Missing or non-owned event raises `event_not_found` → masked `404`.
- **FR-5 Event service.** Create/list/get/update/set-status functions. Update rejects capacity below current registration count with `409`. Open/close are idempotent.
- **FR-6 Event API.** `POST /api/events` → `201`; `GET /api/events` → `200 EventSummary[]`; `GET /api/events/{id}` → `200 EventOut`; `PATCH /api/events/{id}` → `200 EventOut`; `POST /api/events/{id}/open` and `/close` → `200 EventOut`.
- **FR-7 Attendees & resend.** `GET /api/events/{id}/registrations` → `200 AttendeeOut[]`; `POST /api/events/{id}/registrations/{rid}/resend` → `200 ResendOut`. Email uses injected `send_ticket_email` seam reading optional `Settings.resend_api_key` / `Settings.resend_from` (already documented in `backend/.env.example` and permitted by constitution §8), with console fallback and `email_status = skipped` when no key (S11); failures never roll back.
- **FR-8 Frontend API & create form.** Typed wrappers in `frontend/src/api/events.ts`; `CreateEventPage` at `/events/new` submits `EventCreate`, attaches Bearer token, and redirects to `/events` on success.
- **FR-9 Dashboard integration.** Remove `DashboardPage` 404 fallback; render `EventSummary[]`; add Open/Close buttons and Attendees link.
- **FR-10 Attendees UI & verification.** `EventAttendeesPage` at `/events/:eventId/attendees` lists attendees and resends tickets. Verification: `.venv\Scripts\python -m pytest`, `npm.cmd run test`, `npm.cmd run lint`, `npm.cmd run build`. No commits.

## 6. Non-Functional Requirements

- **Security:** S1/S2/S3 (`get_current_organizer` only), S4 (no tokens persisted), S5 (masked 404), S9 (CORS already configured), S10 (allowlist unchanged), S11 (email fallback), S12 (normalization).
- **Data integrity:** D1, D2, D3, D4, D7, D8, D9, D10, D11.
- **Testing:** every task is red → green; no live Resend/Google calls; deterministic RNG and fixed clock fixtures.
- **Simplicity:** no queues, caches, Docker, microservices, or new dependencies.

## 7. Acceptance Criteria Checklist

- [ ] `POST /api/events` returns `201` with an 8-character base62 slug and `/e/{slug}` link.
- [ ] `GET /api/events` returns only current organizer events with counts.
- [ ] Cross-owner `GET`/`PATCH`/`open`/`close`/`registrations`/`resend` return identical `404` to a missing ID.
- [ ] `starts_at >= ends_at` (create or partial PATCH merged against the persisted row) and `capacity <= 0` return `422`.
- [ ] `PATCH` capacity below current registrations returns `409 capacity_below_registration_count`.
- [ ] Open/close repeated calls remain `200` and do not duplicate rows.
- [ ] Attendee list shows only the owned event's rows; resend updates `email_status` with no stack trace.
- [ ] Dashboard no longer falls back on `404`; Create Event and Attendees pages work.
- [ ] All backend/frontend checks pass and no task commits.
