# WS6 QR & Email — Validation

**Feature folder:** `specs/feature/2026-11-27-ws6-qr-email/`
**Milestone:** M1 — Workstream WS6 (QR & Email)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 0. Seams Under Test

| Seam | Catches | Misses |
|---|---|---|
| `Settings` validators | Env-only base URL/upload dir, optional Resend fields | Real DNS/TLS behavior |
| `is_uuid4_token` / `qr_file_path` | Path traversal, non-UUID4, PII filenames | Filesystem permission errors in production |
| `ensure_qr_png` | PNG bytes, idempotent artifact, token encoding | QR scanner compatibility |
| Static mount | HTTP serving, missing-file masking | CDN/object storage behavior |
| `QRStaticFiles.check_config()` | Missing `UPLOAD_DIR` → `404 not_found` instead of `RuntimeError` → `500` | Permissions on a real persistent volume |
| `build_ticket_email` | Escaping, CID, static URL, naive datetime | Real email client rendering |
| `ResendEmailGateway` | SDK payload and exception boundary | Resend delivery/reputation |
| `ticket_delivery` | `sent`/`failed`/`skipped`, no rollback, status commit | External provider latency |
| Background session injection | Wrong DB handle, `unreachable.invalid` connection, stale session | Production `SessionLocal` misconfiguration |
| Background exception guard | Post-`201` crash, raw traceback, stuck `pending` on I/O failure | Crash after the process has exited |
| Organizer resend | Owner scoping and recomputed status | Frontend button UX beyond existing page |

## 1. Automated Test Matrix

| Test file | Coverage target | Key cases & invariants |
|---|---|---|
| `backend/tests/test_settings.py` | FR-1, FR-2 | Default `app_base_url` compatibility with existing fixtures, valid/normalized override, default/custom `upload_dir`, optional Resend fields, pinned deps importable; `conftest.py` uses `tmp_path` uploads and `README.md` env table matches `.env.example` |
| `backend/tests/test_qr.py` | FR-3 | Canonical UUID4 only, PNG magic bytes, idempotent reuse, no PII/path traversal |
| `backend/tests/test_static_qr.py` | FR-4 | Valid PNG response, missing file → `404 not_found`, missing upload directory → `404` not `500`, no import-time mkdir; `Settings(upload_dir=tmp_path/"qrcodes")` via `create_app` needs no mount override |
| `backend/tests/test_ticket_email.py` | FR-5 | Escaped details, `quote=True` `href`, no double slash, event/attendee content, `cid:qrcode`, static URL, naive datetime; `png_bytes` passed in so no filesystem setup |
| `backend/tests/test_resend_gateway.py` | FR-6 | `from`/`to`/subject/HTML/attachment payload, placeholder-key skip, exception containment |
| `backend/tests/test_ticket_delivery.py` | FR-7 | `sent`/`failed`/`skipped`, commit+refresh, no rollback, PNG I/O failure → `failed`, unexpected background exception logged by type only without re-raise, no secret/PII/QR-byte logs |
| `backend/tests/test_public_api.py` | FR-7 | Registration `201 pending`; `public_client` injects `session_factory`; background task updates DB row to terminal state via injected `app.state.session_factory` or active `db_session`; `caplog.clear()` before duplicate `409`; no `unreachable.invalid:3306` connection |
| `backend/tests/test_events_api.py` | FR-8 | Resend owner-scoped; non-owner/unknown → `404 registration_not_found`; canonical lowercase UUID4 seeded tokens; returns recomputed status |
| `backend/tests/test_email_fallback.py` | FR-7, FR-8 | Updated in T5 alongside retired `send_ticket_email` callers, or folded into `test_ticket_delivery.py`; missing/placeholder key → `skipped`, gateway exception → `failed` |

`npm.cmd run test`, `npm.cmd run lint`, and `npm.cmd run build` remain green with React components unchanged (only `frontend/vite.config.ts` adds the `/static` dev proxy).

## 2. Reference Fixtures

```python
from datetime import datetime

QR_TOKEN_FIXTURE = "550e8400-e29b-41d4-a716-446655440000"
INVALID_TOKENS = [
    "550E8400-E29B-41D4-A716-446655440000",
    "550e8400-e29b-11d4-a716-446655440000",
    "../../etc/passwd",
    " 550e8400-e29b-41d4-a716-446655440000",
    "",
]
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
APP_BASE_URL_FIXTURE = "http://127.0.0.1:5173"
RESEND_FROM_FIXTURE = "tickets@seminar.example"
EMAIL_CID = "qrcode"

EVENT_FIXTURE = {
    "id": 10,
    "title": "Research <Seminar>",
    "location": "Room 101",
    "starts_at": datetime(2026, 12, 5, 9, 0),
    "ends_at": datetime(2026, 12, 5, 12, 0),
    "slug": "k7f2q9ab",
}

REGISTRATION_FIXTURE = {
    "id": 100,
    "event_id": 10,
    "full_name": "<Alice> Doe",
    "email": "alice@example.com",
    "contact_number": "123456789",
    "qr_token": QR_TOKEN_FIXTURE,
    "email_status": "pending",
}

STATIC_URL_FIXTURE = (
    "http://127.0.0.1:5173/static/qrcodes/"
    "550e8400-e29b-41d4-a716-446655440000.png"
)
```

`EVENT_FIXTURE` and `REGISTRATION_FIXTURE` include angle brackets to prove HTML escaping. `tmp_path` is used for `upload_dir`. A fake gateway records payloads; no live Resend call occurs.

## 3. Mandatory Constitution Compliance Matrix

| Rule ID | Invariant | Enforcement | Verification |
|---|---|---|---|
| Axiom 1 | MySQL is the single source of truth | `email_status` committed to DB; PNG is a derived artifact | `test_ticket_delivery.py`, manual DB check |
| Axiom 2 | Verify server-side on every protected action | Organizer `/resend` resolves identity via `get_current_organizer` and checks `get_owned_event`; non-owned registration masked as `404 registration_not_found` | `test_events_api.py` |
| Axiom 3 | Relational integrity enforced by schema | Existing `qr_token`/`(event_id,email)` uniques and status CHECK reused | `test_models.py`, migration check |
| Axiom 4 | Critical actions are idempotent | `ensure_qr_png` reuses an existing `{token}.png` instead of regenerating it; WS5 duplicate-registration guard unchanged | `test_qr.py`, `test_public_api.py` |
| Axiom 5 | Demo-scale simplicity | Local disk, no queue/cache/object storage | Code review |
| Axiom 6 | Least privilege | Organizer resend remains owner-scoped | `test_events_api.py` |
| Axiom 7 | Deployability by configuration | `APP_BASE_URL` and `UPLOAD_DIR` env-driven; no hardcoded host | `test_settings.py` |
| Axiom 8 | Tests are part of done | Full matrix with red→green tasks | All automated suites |
| Axiom 7 (background seam) | Config-driven DB handle in background work | `deliver_by_registration_id` takes `settings`, `db_factory`, `db`, and `gateway`; app stores `session_factory` in state | `test_public_api.py`, `test_ticket_delivery.py` |
| S1 | Firebase Auth only; attendees anonymous | Public registration stays token-free; background task is server-side | `test_public_api.py` |
| S2 | Shared organizer dependency | Resend route still uses `get_current_organizer` | `test_events_api.py` |
| S3 | Identity from token claims | No organizer identity accepted from resend body | `test_events_api.py` |
| S4 | No secrets/tokens in logs or DB | Logs use IDs, UUID URL, exception type only; post-`201` background guard logs `type(exc).__name__` only | `caplog` assertions, `test_ticket_delivery.py` |
| S5 | Ownership checked; non-owned masked 404 | `get_owned_event` + `get_event_registration` before delivery | `test_events_api.py` |
| S6 | Duplicate never reveals QR | WS5 duplicate path unchanged | `test_public_api.py` |
| S8 | QR payload is UUID4 only | Canonical UUID4 regex; PNG encodes token only | `test_qr.py` |
| S9 | Restricted CORS | Static mount uses existing app middleware | `test_static_qr.py`, `test_cors.py` |
| S11 | Resend fallback without key | Missing/placeholder key → `skipped` with console note | `test_ticket_delivery.py` |
| S12 | Public input normalized | Email/name already normalized by WS5; HTML escaped here | `test_ticket_email.py` |
| D3 | Unique constraints | `qr_token` unique; one filename per token | `test_qr.py` |
| D7 | Alembic only | No migration; no `create_all` | Code review |
| D9 | `email_status` enum | Only `pending`/`sent`/`failed`/`skipped` written | `test_ticket_delivery.py` |
| D10 | Naive local datetime | Email formats stored values without timezone conversion | `test_ticket_email.py` |
| §5 | Error body and statuses | 404/500 with `{code,message}`; background failures do not alter 201 | `test_static_qr.py`, `test_public_api.py` |
| §6 | Milestone 1 scope discipline | QR PNG + Resend email in scope; check-in and camera deferred to WS7/M2 | Code review, manual QA |

Axioms 2 and 4 are applicable and covered above (owner-verified `/resend` and idempotent `ensure_qr_png` reuse). Not applicable to this feature: S7 and D6 (WS7), S10 (allowlist enforcement already WS3), D1/D2/D4/D5/D8/D11 (no schema or event-rule change in WS6).

## 4. Manual QA & Exploratory Runbook

1. Start backend (`:8000`) and frontend (`:5173`) per README with `APP_BASE_URL=http://127.0.0.1:5173` and a writable `UPLOAD_DIR`; confirm `frontend/vite.config.ts` proxies `/static` to `http://127.0.0.1:8000`.
2. Register an attendee through `/e/{slug}`; the API response shows `email_status = pending`.
3. Confirm `UPLOAD_DIR/{qr_token}.png` exists and clicking the ticket email's `http://127.0.0.1:5173/static/qrcodes/{qr_token}.png` link (proxied to `:8000`) shows a scannable QR containing only the UUID4 token; before any PNG exists, the same URL returns `404 not_found`, never `500`.
4. Without a Resend key, confirm the log says `ticket_email_skipped`; the attendee row becomes `skipped`; the organizer attendee list shows `skipped`.
5. With a real key, confirm the email includes event title/location/time, attendee name, inline QR image, and static URL; the row becomes `sent`.
6. Force a gateway failure in a local test double; confirm the row becomes `failed`, the registration remains, and logs contain only the exception type.
7. Press Resend Ticket on the organizer attendee list; confirm status updates without a page reload failure.
8. As a second organizer, attempt resend for the first organizer's attendee; confirm `404 registration_not_found`.
9. Open `/docs` and verify no new endpoint was added.
10. Confirm no test run wrote `backend/uploads/qrcodes/`, and run `git status` to verify no task commit.
