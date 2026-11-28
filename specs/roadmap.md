`# Roadmap — Seminar Registration System

**Status:** Approved v1.0
**Ratified:** 2026-11-23

## Phased overview

| Phase | Goal |
|---|---|
| **M1** | Functional local demo of the full organizer → attendee → check-in lifecycle |
| **M2** | Deployment, camera scanning, and operational hardening |
| **M3** | Expansion: multi-organizer, richer attendee options, analytics |

## M1 — workstreams & tasks

| ID | Workstream | Tasks |
|---|---|---|
| **WS1** | Foundation | Git init + `.gitignore`; backend venv/pyproject + FastAPI skeleton + `/health`; frontend Vite + router + typed API client; MySQL database + Alembic init; `.env.example`; README |
| **WS2** | Data layer | Organizer/Event/Registration models; initial migration; FKs, uniques, checks, indexes |
| **WS3** | Auth | Firebase project + Google provider; service account config; frontend login/protected routes; `GET /auth/me`; `get_current_organizer`; allowlist |
| **WS4** | Organizer events | Create/list/get/update; slug generation; open/close; capacity rules; attendee list; resend email |
| **WS5** | Public registration | Public event page + form; validation/normalization; duplicate/closed/full handling; transactional capacity check |
| **WS6** | QR & email | UUID token; PNG generation; static serving; Resend HTML + inline CID + static URL; `email_status`; console fallback |
| **WS7** | Check-in | Check-in page; `POST /events/{id}/check-in`; atomic update; result matrix; ownership enforcement |
| **WS8** | Quality & verification | pytest critical invariants; four manual verifications; fresh-DB migration; secret scan; setup docs |

## M1 — mandatory exit criteria

- [ ] All four project-requirement verifications pass:
  1. Test registration row stored accurately.
  2. Unique QR image/token generated for that registration.
  3. Confirmation email arrives with event details + QR.
  4. Scanning the QR marks `checked_in`; rescanning reports `already_checked_in`.
- [ ] `pytest` passes for capacity enforcement, duplicate registration, atomic check-in, and ownership.
- [ ] `alembic upgrade head` works on an empty database.
- [ ] No secrets in git; `.env.example` complete.
- [ ] Organizer allowlist enforced; non-owned resources return 404.
- [ ] App runs locally using only the README steps.
- [ ] Backend is deployable as a single instance via env configuration.

## M2 — deployment & hardening

- Select deployment target; provision MySQL; configure HTTPS, CORS, env secrets, and persistent uploads.
- Add camera-based scanning to the check-in page.
- Add rate limiting to the public registration endpoint.
- Add timezone support for event display.
- Verify the Resend sending domain; add delivery monitoring.
- Add structured logging and basic error monitoring.

**Exit criteria:** deployed demo reachable over HTTPS; registration → email → check-in works in the deployed environment; camera scan works on a phone; secrets only in platform config.

## M3 — expansion

Multi-organizer/multi-tenant support; cancellation and waitlists; analytics; signed or expiring QR tokens; object storage/CDN for QR assets; calendar invites.

**Exit criteria:** defined per feature at M3 planning.

## Definition of done (every task)

Implementation + tests where applicable + migration if schema changed + README/docs update + no secrets committed.

## Open decision (not blocking M1)

Deployment platform for M2 (e.g., a VPS with MySQL vs. a managed platform with a MySQL add-on). If the platform's filesystem is ephemeral, QR storage must move to a persistent volume or object storage.
