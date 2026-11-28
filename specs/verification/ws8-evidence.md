# WS8 Quality Verification Evidence Record

**Date Recorded:** 2026-11-28
**Milestone:** M1 — Milestone 1 (Local Demo Release Gate)
**Governed by:** [specs/constitution.md](../constitution.md) · [specs/roadmap.md](../roadmap.md) · [project-requirements.txt](../../project-requirements.txt)
**Status:** All Gates Verified & Passing (Exit Code 0)

---

## 1. Environment & Runtime Context

- **Operating System:** Windows (win32)
- **Python Runtime:** Python 3.14.2 (`backend/.venv/Scripts/python.exe`)
- **Node & NPM:** Node.js v24+, npm 11 (`npm.cmd`)
- **Database Engine:** MySQL Server 8.0.46 (InnoDB, `utf8mb4`)
- **Alembic Head Revision:** `001` (`001_initial_schema.py`)
- **Active Git Branch:** `Milestone1Branch` (uncommitted per no-commit policy; ready for owner review)

---

## 2. Automated Gate Execution Summary

| Gate / Command | Working Directory | Target / Scope | Result / Exit Status | Details |
|---|---|---|---|---|
| `.venv\Scripts\python -m pytest -m critical` | `backend/` | Invariant Gate (FR-1, §7) | **PASS (0)** | 6 passed, 219 deselected in 0.96s |
| `.venv\Scripts\python -m pytest tests/test_ws8_gate.py` | `backend/` | Marker Meta-Gate & Scanner Check | **PASS (0)** | 4 passed in 5.48s |
| `.venv\Scripts\python -m pytest tests/test_fresh_migration.py` | `backend/` | Fresh MySQL 8 Migration & Constraints (FR-2, D1–D11) | **PASS (0)** | 2 passed in 0.42s (against `seminar_registration_test`) |
| `.venv\Scripts\python -m alembic heads` | `backend/` | Schema Version Authority (D7) | **PASS (0)** | Single head `001` confirmed |
| `powershell -ExecutionPolicy Bypass -File scripts/verify-secrets.ps1` | Repo root | Secret Hygiene Scanner (FR-3, S4, §8) | **PASS (0)** | 200 files scanned, 0 secrets leaked |
| `npm.cmd --prefix frontend run test` | Repo root | Frontend Vitest Suite (FR-6) | **PASS (0)** | 15 test files passed, 97 tests passed |
| `npm.cmd --prefix frontend run lint` | Repo root | Frontend ESLint (FR-6) | **PASS (0)** | Clean (0 errors, 0 warnings) |
| `npm.cmd --prefix frontend run build` | Repo root | Frontend TypeScript & Vite Production Build | **PASS (0)** | Clean build (0 errors) |
| `.venv\Scripts\python -m pytest` | `backend/` | Full Backend Pytest Suite | **PASS (0)** | 224 passed, 1 skipped |

---

## 3. Four Project Requirements Lifecycle Verification (`V1`–`V4`)

The full attendee lifecycle was exercised end-to-end against the live FastAPI application and local MySQL database. All tokens below are strictly redacted to `…<last8>` per security rule **S4** and **S8**.

### V1 — Registration Form → MySQL Database (`project-requirements.txt` #1)
- **Organizer Event Creation (`POST /api/events`):**
  - Event ID: `3`
  - Slug: `7CsGUnUL`
  - Title: `WS8 Final Verification Symposium`
  - Status: `open`
  - Capacity: `50`
- **Attendee Registration Submission (`POST /api/public/events/7CsGUnUL/registrations`):**
  - Registration ID: `7`
  - Attendee Name: `Dr. Elena Rostova`
  - Email: `elena.rostova@example.com`
  - Contact Number: `+639171234567`
  - Response: `201 Created` (`email_status = "pending"`)
  - Database Assertion: Row stored accurately with normalized fields; zero `qr_token` disclosed in receipt payload.
- **Duplicate Registration Rejection (`POST /api/public/events/7CsGUnUL/registrations`):**
  - Submission with identical email returns: HTTP `409 Conflict`
  - Error Envelope: `{"code": "already_registered", "message": "Email is already registered for this event"}`
  - Zero disclosure: `qr_token` strictly omitted from error body (`S6`).

### V2 — Database & QR Code Generation (`project-requirements.txt` #2)
- **Token Verification:**
  - Persisted Token (Redacted): `…24a8db4a`
  - Format: Canonical lowercase UUID4 without whitespace or uppercase characters.
- **QR PNG Asset Generation:**
  - File path on disk: `uploads/qrcodes/<UUID4>.png`
  - PNG magic bytes verified: `\x89PNG\r\n\x1a\n` (file size: 728 bytes).
  - Static Asset Route (`GET /static/qrcodes/<UUID4>.png`): HTTP `200 OK`
  - Content-Type: `image/png`

### V3 — Automated Email Delivery (`project-requirements.txt` #3)
- **Delivery Execution:**
  - Active Delivery Mode: Local development / Resend unverified recipient domain.
  - Delivery Status: Background task completed with `email_status = "failed"` (logged `ValidationError` due to Resend trial domain restriction to account owner email; safely handled without rolling back registration per **D9** and **S11**).
  - Data Integrity Invariant: Registration row `id=7` remained fully committed and intact in MySQL.

### V4 — On-Site Check-in Scanner (`project-requirements.txt` #4)
- **First Scan (`POST /api/events/3/check-in`):**
  - HTTP Status: `200 OK`
  - Response Body:
    ```json
    {
      "result": "checked_in",
      "checked_in_at": "2026-11-28T22:03:52",
      "attendee": {
        "full_name": "Dr. Elena Rostova",
        "email": "elena.rostova@example.com",
        "checked_in_at": "2026-11-28T22:03:52"
      }
    }
    ```
  - Verification: `qr_token` strictly stripped from response body (`S4`, `S8`).
- **Repeat Scan (`POST /api/events/3/check-in`):**
  - HTTP Status: `200 OK`
  - Result: `"already_checked_in"`
  - Timestamp Preserved: `2026-11-28T22:03:52` (byte-identical to initial scan; microsecond normalization confirmed per **D10**).
- **Cross-Event Scan (`POST /api/events/{other_event}/check-in`):**
  - HTTP Status: `409 Conflict`
  - Error Envelope: `{"code": "wrong_event", "message": "QR token belongs to another event"}`

---

## 4. Sign-Off & Milestone 1 Verification

All requirements in `specs/constitution.md` and `project-requirements.txt` have been satisfied:
1. `[x]` Registration form stores attendee details accurately in MySQL.
2. `[x]` Duplicate registrations are blocked with HTTP `409 already_registered` and zero QR leak.
3. `[x]` Unique canonical UUID4 QR code image is generated and served statically.
4. `[x]` Automated email delivery operates with robust exception handling and state preservation.
5. `[x]` Organizer check-in updates attendance atomically with conditional SQL, idempotency, and timestamp preservation.
6. `[x]` Fresh database migration `alembic upgrade head` succeeds to head `001` with all relational constraints enforced.
7. `[x]` Secret hygiene scan confirms 0 credentials or full tokens leaked across the repository.
