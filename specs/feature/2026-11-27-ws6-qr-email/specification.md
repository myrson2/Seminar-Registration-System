# WS6 QR & Email — Specification

**Feature folder:** `specs/feature/2026-11-27-ws6-qr-email/`
**Milestone:** M1 — Workstream WS6 (QR & Email)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Context & Motivation

[specs/roadmap.md](../../roadmap.md) defines WS6 as UUID token, PNG generation, static serving, Resend HTML with inline CID and a static URL, `email_status`, and console fallback. [WS2 Data Layer](../2026-11-27-ws2-data-layer/specification.md) already stores a UUID4 `registration.qr_token`; [WS5 Public Registration](../2026-11-27-ws5-public-registration/specification.md) generates the token and leaves `email_status = pending`; [WS4 Organizer Events](../2026-11-27-ws4-organizer-events/specification.md) owns the resend endpoint this feature reuses.

The current `backend/app/core/email.py` sends only plain HTML text, has no QR image, no inline CID, no static URL, and no PNG artifact. `backend/.env.example` documents `UPLOAD_DIR` and `APP_BASE_URL`, but `Settings` does not expose them; `backend/requirements.txt` lacks `qrcode`, `Pillow`, and `resend`; `backend/app/main.py` has no static mount. WS6 closes those gaps without changing the database schema or adding a new endpoint.

## 2. Approaches Considered & Decision

| Approach | Summary | Verdict |
|---|---|---|
| **A. Post-commit ticket delivery service** | WS5 registration returns `201 pending`; a FastAPI background task generates the PNG, sends the email, and updates status. Resend reuses the same delivery service. | **SELECTED** — satisfies D9, S8, S11, keeps registration atomic, and preserves the WS5 response contract. |
| B. Send email inside the registration transaction | Fewer moving parts, but external failure can roll back or delay a valid registration. | Rejected — violates D9 and couples delivery to DB state. |
| C. Store QR PNG bytes in MySQL | One less filesystem dependency. | Rejected — no schema change allowed in WS6; static serving is on the roadmap. |
| D. Email only a static URL without inline CID | Simpler email content. | Rejected — roadmap explicitly requires inline CID plus static URL. |

**Static link origin decision (SELECTED):** add `server.proxy['/static']: 'http://127.0.0.1:8000'` in `frontend/vite.config.ts` so `APP_BASE_URL=http://127.0.0.1:5173` resolves both `/e/{slug}` and `/static/qrcodes/{qr_token}.png` from one local origin, with no React component changes. **Rejected:** pointing `APP_BASE_URL` (or a separate static base URL) at `http://127.0.0.1:8000`, which splits link origins and requires extra per-environment URL plumbing that would not match single-origin deployment.

## 3. Goals, Non-goals, Anti-goals

**Goals:**
- Implement FR-1…FR-9: config, dependencies, QR PNG generation, static serving, HTML composition, Resend gateway, delivery orchestration, resend reuse, and verification.
- Generate one deterministic PNG per `qr_token`, served at `/static/qrcodes/{qr_token}.png`.
- Send event details, inline CID QR image, and static URL fallback without leaking secrets or writing credentials to logs.

**Non-goals:**
- Check-in page, token input, atomic check-in, and result matrix (WS7).
- Camera scanning, object storage, delivery monitoring, and rate limiting (M2).
- New public or organizer API route; frontend component changes; database migration.

**Anti-goals:**
- Logging API keys, service-account JSON, database passwords, full attendee PII, or QR image bytes.
- Building file paths from unvalidated tokens or user-controlled names.
- Returning an existing QR on duplicate registration (S6 remains WS5 behavior).
- Blocking or rolling back a registration because Resend failed.

## 4. User Stories

- **US-1** GIVEN a completed WS5 registration, WHEN the background task runs, THEN a unique PNG named from the UUID4 `qr_token` exists under `UPLOAD_DIR`.
- **US-2** GIVEN a configured Resend key, WHEN delivery runs, THEN the attendee receives HTML with event details, an inline CID QR image, and a static URL fallback.
- **US-3** GIVEN no API key or a placeholder key, WHEN delivery runs, THEN no external call is made, `email_status = skipped`, and a console note contains only IDs/URL, not secrets.
- **US-4** GIVEN the Resend gateway raises, WHEN delivery runs, THEN `email_status = failed`, the exception does not propagate to registration, and the organizer can retry.
- **US-5** GIVEN an organizer owns an event, WHEN they press Resend Ticket, THEN the existing owner-scoped endpoint returns the recomputed `email_status`; non-owners receive `404 registration_not_found`.

## 5. Functional Requirements

- **FR-1 Settings.** Add `app_base_url: str = "http://127.0.0.1:5173"` and `upload_dir: str = "uploads/qrcodes"` to `Settings`. The default keeps existing `Settings(_env_file=None, ...)` fixtures valid; custom `app_base_url` values must be `http(s)://host[:port]`, not `*`, with no path or trailing slash. Keep `resend_api_key` and `resend_from` optional.
- **FR-2 Dependencies.** Add `qrcode==8.2`, `Pillow==13.0.0`, and `resend==2.55.0` to `backend/requirements.txt`; `requirements-dev.txt` inherits them. Run `uv pip install -r requirements-dev.txt --python .venv` from `backend/` in T1 before importing them. No frontend dependency is added.
- **FR-3 QR generation.** `backend/app/core/qr.py` validates UUID4 tokens canonically, builds only `{token}.png` filenames, creates the upload directory on demand, and reuses an existing PNG. PNG content encodes the raw UUID4 token string.
- **FR-4 Static serving.** `backend/app/main.py` mounts a `QRStaticFiles` subclass of Starlette `StaticFiles` at `/static/qrcodes`, overriding `check_config()` to raise a Starlette `HTTPException(404)` when `self.directory` is absent so the first request before any PNG is created returns `404 not_found` instead of a `RuntimeError` → `500`. `check_dir=False` only skips the import-time `os.stat`; it does not disable the per-request `check_config()`. `create_app(settings)` mounts `settings.upload_dir` directly, so tests only set `upload_dir=str(tmp_path / "qrcodes")` and need no route-mount override. In local dev, `frontend/vite.config.ts` proxies `/static` to `http://127.0.0.1:8000` while `APP_BASE_URL` remains `http://127.0.0.1:5173`; no React component changes.
- **FR-5 Email composition.** `backend/app/core/email.py` builds escaped HTML containing attendee name, event title, location, naive local `starts_at`/`ends_at`, check-in instructions, `<img src="cid:qrcode">`, and `{APP_BASE_URL}/static/qrcodes/{qr_token}.png`. Text uses `html.escape(...)` and the `href` attribute uses `html.escape(..., quote=True)`; normalized origins prevent double slashes. It never includes API keys or QR bytes in the body.
- **FR-6 Resend gateway.** `backend/app/gateways/resend.py` owns the external SDK call and sends `from`, `to`, `subject`, `html`, and a base64 PNG attachment with `content_id = "qrcode"`. Missing/placeholder keys are handled before the call; gateway exceptions and QR PNG I/O failures are converted to `failed` by the delivery service and never re-raised to the HTTP layer.
- **FR-7 Delivery orchestration.** `backend/app/services/ticket_delivery.py` loads registration + event through a repository, ensures the PNG exists, selects `skipped`/`sent`/`failed`, commits and refreshes `email_status`, and returns the status. `deliver_by_registration_id` accepts optional `settings`, `db_factory`, `db`, and `gateway`; production passes `request.app.state.settings` and `request.app.state.session_factory`, while tests pass an injected factory bound to the SQLite test engine or the active `db_session`. It must never make an unconditional global `SessionLocal()` connection in tests. WS5's public POST adds a FastAPI `BackgroundTasks` entry after its receipt is built, so the `201` body still shows `pending`. After that `201`, the background wrapper catches all unexpected exceptions, logs only `type(exc).__name__`, and never re-raises into the worker; when a session is available the row is best-effort set to `failed`.
- **FR-8 Resend reuse.** `POST /api/events/{id}/registrations/{rid}/resend` remains the only resend endpoint. `backend/app/services/events.py` delegates to the same delivery service after `get_owned_event` + `get_event_registration`; masked `404 registration_not_found` behavior is unchanged.
- **FR-9 Verification.** `.venv\Scripts\python -m pytest`, `npm.cmd run test`, `npm.cmd run lint`, `npm.cmd run build`; no live Resend call, no migration, no commits.

## 6. Non-Functional Requirements

- **Security/privacy:** S1 (attendees anonymous), S2/S3 (organizer identity from token for resend), S4 (no secret/PII/QR-byte logs), S5 (owner-scoped resend), S6 (duplicate still hides QR), S8 (UUID4 only), S9 (CORS), S11 (fallback), S12 (escaped public data).
- **Data integrity:** D3 (`qr_token` unique), D7 (no migration), D9 (`email_status` enum), D10 (naive local datetime).
- **Testing:** mocked gateway, `tmp_path` uploads, deterministic UUID fixture, PNG magic-byte check.
- **Simplicity:** single backend instance, local disk, no queue/cache/object storage in M1.

## 7. Acceptance Criteria Checklist

- [ ] `Settings` exposes validated `app_base_url` and `upload_dir`; default `app_base_url` does not break existing `Settings(...)` fixtures; `.env.example` labels them WS6.
- [ ] `requirements.txt` pins qrcode, Pillow, and Resend; T1 installs them; no frontend dependency change.
- [ ] A valid registration produces exactly one `{qr_token}.png` with PNG magic bytes.
- [ ] Invalid/non-UUID4 tokens never produce a file path.
- [ ] `/static/qrcodes/{token}.png` serves the PNG; missing file returns `404 not_found`.
- [ ] A first request before `UPLOAD_DIR` exists returns `404 not_found`, never `500`; local Vite dev proxies `/static` to `:8000` so the `:5173` static link works.
- [ ] Email HTML contains escaped event/attendee details, `quote=True` `href` escaping, no double slash, `cid:qrcode`, and the static URL.
- [ ] Placeholder/missing key returns `skipped` with no gateway call; gateway exception or PNG I/O failure returns `failed` without raising; success returns `sent`.
- [ ] An unexpected post-`201` background exception is logged by type only and does not crash the worker or change the receipt.
- [ ] Registration `201` body still reports `email_status = pending`; background delivery later updates the DB row using an injected session/factory, never `unreachable.invalid:3306`.
- [ ] Resend is owner-scoped; non-owner returns `404 registration_not_found`.
- [ ] No secrets, service-account JSON, API keys, QR bytes, or full PII appear in logs.
- [ ] All checks pass and no task commits.
