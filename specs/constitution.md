# Constitution — Seminar Registration System

**Status:** Approved v1.0
**Scope:** Milestone 1 (M1)
**Ratified:** 2026-11-23

## 1. Purpose

This document defines the non-negotiable architectural, security, data-integrity, and scope rules for the Seminar Registration System. When any other document conflicts with this one, the constitution wins.

## 2. Core philosophy & axioms

1. **MySQL is the single source of truth.** Email is delivery, never state.
2. **Verify server-side.** Identity and ownership are checked on every protected action.
3. **Relational integrity is enforced by the schema** — foreign keys, unique constraints, checks — not only by application code.
4. **Critical actions are idempotent.** Duplicate registrations are blocked; check-in is recorded exactly once.
5. **Demo-scale simplicity.** No queues, caches, microservices, Docker, or premature abstraction in M1.
6. **Least privilege.** Attendees are anonymous; organizers see and modify only their own events.
7. **Deployability by configuration.** No environment-specific hardcoding; secrets live in env vars.
8. **Tests are part of done.** Critical invariants require automated coverage.

## 3. Security & auth invariants

- **S1.** Firebase Auth is the only authentication mechanism. Only organizers sign in (Google); attendees never authenticate.
- **S2.** Every protected endpoint uses one shared dependency, `get_current_organizer`, which verifies the Firebase ID token with `firebase-admin`, requires `email_verified`, extracts `uid` and `email`, and upserts the `organizers` row.
- **S3.** Organizer identity comes only from verified token claims — never from the request body, query string, or headers.
- **S4.** No Firebase ID/refresh tokens, service-account JSON, Resend API keys, or database passwords are stored in MySQL, committed to git, or written to logs.
- **S5.** Every organizer resource is ownership-checked. Non-owned resources return **404** to mask existence (IDOR prevention).
- **S6.** A duplicate registration returns `409 already_registered` and **never** reveals the existing QR.
- **S7.** Check-in is atomic and recorded once. A second scan returns `already_checked_in`; a QR belonging to another event returns `wrong_event`.
- **S8.** QR payload is a UUID4 only — no PII. The QR URL is treated as a bearer capability, acceptable for M1.
- **S9.** CORS origins are configured from env and restricted to the deployed frontend origin.
- **S10.** `ORGANIZER_ALLOWLIST` restricts who may become an organizer; the demo runs with it set.
- **S11.** Resend requires a verified sender domain before real attendee delivery. Without an API key, the app falls back to console logging and marks `email_status = skipped`.
- **S12.** Public input is validated and normalized: emails trimmed and lowercased; contact number stored as a string.

## 4. Data integrity & database standards

- **D1.** MySQL 8.0, InnoDB, `utf8mb4`.
- **D2.** Foreign keys: `events.organizer_id → organizers.id`; `registrations.event_id → events.id ON DELETE CASCADE`.
- **D3.** Unique constraints: `organizers.firebase_uid`, `organizers.email`, `events.slug`, `registrations.qr_token`, and `(registrations.event_id, registrations.email)`.
- **D4.** `CHECK (capacity > 0)` on events.
- **D5.** Registration acceptance (open + capacity) is evaluated inside a transaction with an event row lock — no read-then-insert race.
- **D6.** Check-in uses `UPDATE ... WHERE checked_in_at IS NULL` to guarantee single transition.
- **D7.** Alembic is the only schema-change mechanism. `create_all` is forbidden in deployed environments.
- **D8.** Capacity edits below the current registration count are rejected with `409`.
- **D9.** `email_status` is one of `pending | sent | failed | skipped`. A failed email never rolls back a registration.
- **D10.** Times are stored as local naive `DATETIME` in M1 under a documented single-timezone assumption; timezone support is deferred.
- **D11.** Event slugs are server-generated 8-character base62 values, retried on collision.

## 5. API & error semantics

| Status | Meaning |
|---|---|
| `200` | Success; check-in returns `checked_in` or `already_checked_in` |
| `201` | Resource created |
| `401` | Missing/invalid Firebase token |
| `404` | Not found, or resource not owned (masked) |
| `409` | `already_registered`, `event_closed`, `event_full`, `wrong_event`, `capacity_below_registration_count` |
| `422` | Request validation failure |

Error body shape:

```json
{ "code": "...", "message": "..." }
```

Stack traces are never returned to clients.

## 6. Milestone 1 scope discipline

**In scope:** organizer Google login; event create/update with shareable slug; open/close + capacity; public registration form; QR generation; Resend ticket email; attendee list; resend email; check-in web page with token input; organizer allowlist.

**Out of scope for M1:** attendee accounts; cancellation/waitlist; payments; analytics; multi-tenant admin; native app; timezone conversion; rate limiting; CI/CD; Docker; deployment automation; camera scanning (M2).

## 7. Quality gate & definition of done

- Automated `pytest` coverage for: capacity enforcement, duplicate registration, atomic check-in, and ownership.
- All four manual project-requirement verifications pass.
- `alembic upgrade head` succeeds against an empty database.
- No secrets committed; `.env.example` complete.
- README documents local setup end-to-end.
- Every task is done only when code, tests, migrations (if schema changed), and docs are complete.

## 8. Deployment & configuration invariants

- Configuration is env-only: `DATABASE_URL`, `FIREBASE_SERVICE_ACCOUNT_JSON` (or path), `RESEND_API_KEY`, `RESEND_FROM`, `CORS_ORIGINS`, `ORGANIZER_ALLOWLIST`, `APP_BASE_URL`, `UPLOAD_DIR`.
- `.env` is gitignored; `.env.example` is committed.
- M1 runs as a single backend instance with local disk for QR images.
- Deployment target is selected in M2. If the platform has ephemeral storage, a persistent volume or object storage is required.
- HTTPS is mandatory in deployment.

## 9. Change control

Amendments require explicit approval. Deviations should be recorded as ADRs under `specs/adr/`. This constitution supersedes the original draft design.
