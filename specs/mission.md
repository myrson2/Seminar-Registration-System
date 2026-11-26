# Mission — Seminar Registration System

**Status:** Approved v1.0
**Ratified:** 2026-11-23

## Executive summary

The Seminar Registration System lets a single seminar organizer run the complete attendee lifecycle — publish an event, collect registrations, issue unique QR tickets by email, and verify attendance at the door — without spreadsheets, manual ticket emails, or paper sign-in sheets.

## Problem statement & industry friction

Small seminars are usually run with a form plus a spreadsheet. That creates predictable failures: duplicate entries, lost contact details, no unique ticket per attendee, manual QR/email work, and unreliable door check-in. Organizers cannot answer "who actually attended?" with confidence. Existing event platforms are heavier than a 100-person seminar needs.

## Target persona & user workflow

- **Primary persona:** seminar organizer ("event master") running events of up to 100 attendees.
- **Secondary persona:** attendee, who registers without creating an account.

**Workflow**

1. Organizer signs in with Google.
2. Creates an event with title, schedule, location, and capacity; receives a shareable `/e/{slug}` link.
3. Shares the link.
4. Attendee opens the public page and submits name, email, organization, and contact number.
5. The system stores the registration, generates a unique QR, and emails the ticket via Resend.
6. At the door, the organizer scans/types the token into the check-in page; the system validates and records attendance.
7. The organizer monitors the attendee list and check-in status.

## Value proposition & unfair advantage

- **One relational source of truth** for events, registrations, and attendance.
- **Unique, opaque QR ticket per attendee** — no guessable IDs or PII in the code.
- **Automatic email delivery** with inline QR and a fallback static URL.
- **Idempotent check-in** — no double entries at the door.
- **Small operational footprint** — one FastAPI instance and MySQL; deployable by configuration.
- **Explicit failure semantics** — closed, full, duplicate, wrong event, and already-checked-in are distinct outcomes.

## Measurable success metrics (KPIs)

| Metric | Target |
|---|---|
| Registrations per event | Up to 100 |
| Duplicate registrations for same (event, email) | 0 |
| Accepted registrations with unique QR + DB row | 100% |
| Valid first scans recorded exactly once | 100% |
| Second scan correctly reported as already checked in | 100% |
| Four project-requirement verifications | All pass |
| Email delivery (with verified Resend domain) | ≥ 95% attempted; failures visible and resendable |
| QR disclosure on duplicate registration | 0 |
| Critical-invariant pytest suite | All pass |

## Non-goals

Attendee accounts, ticket cancellation, waitlists, payments, analytics dashboards, multi-tenant administration, native mobile app, timezone conversion, and marketing email.

## Deployment intent

M1 is a local demo that is **deployment-ready by configuration**. Actual hosting is planned for M2; no localhost assumptions may leak into backend configuration.
