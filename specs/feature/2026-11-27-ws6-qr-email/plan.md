# WS6 QR & Email — Implementation Plan (2 days × 3h, hard cap 4h/day)

> **For agentic workers:** execute one task at a time, in order. Each step is a red → green vertical slice: write one failing test, observe failure, implement minimal code, verify pass. Do not commit; the owner commits on a feature branch.

**Goal:** Deliver deterministic QR PNG artifacts, static serving, HTML ticket email with inline CID and static URL, `email_status` transitions, and graceful console fallback without changing WS5's 201 contract.
**Architecture:** `backend/app/api/public.py` → `background task` → `backend/app/services/ticket_delivery.py` → `backend/app/core/qr.py` + `backend/app/core/email.py` + `backend/app/gateways/resend.py` → `backend/app/repositories/tickets.py`; organizer resend reuses the same service.
**Tech Stack:** Python 3.14 · FastAPI 0.165.0 · SQLAlchemy 2.1.9 · Pydantic 2.14.4 · qrcode 8.2 · Pillow 13.0.0 · Resend 2.55.0 · React components unchanged (Vite `/static` dev proxy only). Commands use `.venv\Scripts\python -m <tool>` and `npm.cmd`.
**Spec:** [specs/feature/2026-11-27-ws6-qr-email/](./specification.md)

## Schedule

| Day | Focus Area | Tasks Included | Est. Time | Deliverable |
|---|---|---|---|---|
| 1 | Config, dependencies, QR PNG, static serving | T1 · T2 · T3 | 3h | Valid UUID4 QR file served from `/static/qrcodes` |
| 2 | Email, delivery orchestration, resend, verification | T4 · T5 · T6 | 3h | Ticket email + `email_status` lifecycle with mocked Resend |

## Global Constraints

- Constitution: Axioms 1–8; S1, S2, S3, S4, S5, S6, S8, S9, S11, S12; D3, D7, D9, D10; §5 and §6.
- No schema change, no Alembic revision, no new endpoint, no frontend component change, no commits.
- The only frontend file touched is `frontend/vite.config.ts` for the `/static` dev proxy; React components are untouched.
- Registration remains atomic; email is a post-commit background task and never rolls back a registration.
- Only canonical lowercase UUID4 tokens may become filenames; no PII in paths or logs.
- Resend is always mocked in automated tests; no live network call.
- Local disk is the M1 storage authority; no object storage, queue, or cache.

## Prerequisite

WS5 is implemented: registrations contain UUID4 `qr_token` and `email_status = pending`. `APP_BASE_URL` and `UPLOAD_DIR` are configurable with local defaults, so no `.env` change is required for tests. T1 installs the new pinned dependencies before T2/T4 import qrcode, Pillow, or Resend, and syncs `backend/.env.example` with the `README.md` environment table (WS6 column). T3 adds the Vite `/static` proxy so the local `:5173` static link reaches the `:8000` backend.

## Review Focus

1. PNG exists, has PNG magic bytes, and is named only from a canonical UUID4 (`test_qr.py`).
2. Static route serves valid PNG and masks missing files as `404 not_found` (`test_static_qr.py`).
3. HTML contains escaped details, `cid:qrcode`, and static URL (`test_ticket_email.py`).
4. Missing/placeholder key → `skipped`; gateway exception → `failed`; success → `sent` (`test_ticket_delivery.py`).
5. Registration response stays `pending` while background delivery updates the row (`test_public_api.py`).
6. Organizer resend stays owner-scoped and returns recomputed status (`test_events_api.py`).
7. No secret or QR bytes in logs (`caplog` assertions).
8. Existing `Settings(...)` fixtures still construct without `app_base_url`; overridden values are validated (`test_settings.py`, `conftest.py`).
9. Background delivery uses injected `app.state.session_factory` or `db_session`, never `unreachable.invalid:3306` (`test_public_api.py`).
10. HTML `href` is escaped with `quote=True` and has no double slash (`test_ticket_email.py`).
11. First static request before `UPLOAD_DIR` exists returns `404 not_found` (not `500`), via `QRStaticFiles.check_config()` override (`test_static_qr.py`).
12. Local `:5173` static links work through the `frontend/vite.config.ts` `/static` proxy; no React component changes (manual QA).
13. Existing tests are collision-free: conftest uses `tmp_path/upload_dir`, `public_client` injects `session_factory`, `caplog.clear()` precedes the duplicate check, resend seeds canonical UUID4 tokens, and `send_ticket_email` is retired only in T5 (`test_public_api.py`, `test_events_api.py`, `test_email_fallback.py`).
14. PNG I/O or unexpected post-`201` background exceptions set `failed` where possible, log only `type(exc).__name__`, and never crash the worker (`test_ticket_delivery.py`, `test_public_api.py`).

---

## Day 1: Config, QR PNG & Static Serving

### T1 — Settings & Dependencies (FR-1, FR-2)

**Files:** Modify `backend/app/core/config.py`, `backend/.env.example`, `README.md`, `backend/requirements.txt`, `backend/tests/conftest.py`; test in `backend/tests/test_settings.py`.
**Interfaces:**
- Consumes: environment variables.
- Produces: `Settings.app_base_url`, `Settings.upload_dir`.

- [ ] Write failing tests for default `app_base_url`, validated override, default/custom `upload_dir`, optional Resend fields, and compatibility with existing `Settings(...)` fixtures.
- [ ] Observe FAIL.
- [ ] Implement settings fields with `app_base_url: str = "http://127.0.0.1:5173"`, URL validator, pin dependencies, update env comments to WS6, and in `backend/tests/conftest.py` add both `app_base_url="http://127.0.0.1:5173"` and `upload_dir=str(tmp_path / "qrcodes")` (with `tmp_path` in the fixture signature) so no test writes real PNGs into `backend/uploads/qrcodes/`.
- [ ] Update the `README.md` environment table rows for `UPLOAD_DIR`, `RESEND_API_KEY`, `RESEND_FROM`, and `APP_BASE_URL` to the WS6 column, matching `backend/.env.example`.
- [ ] Install pinned dependencies: `uv pip install -r requirements-dev.txt --python .venv` from `backend/`.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_settings.py` → PASS.

### T2 — QR Validation & PNG Generation (FR-3)

**Files:** Create `backend/app/core/qr.py`, `backend/app/repositories/tickets.py`; test in `backend/tests/test_qr.py`.
**Interfaces:**
- Consumes: canonical UUID4 string, `upload_dir`.
- Produces: `is_uuid4_token`, `qr_file_path`, `ensure_qr_png`; repository getters/status setter.

- [ ] Write failing tests for canonical UUID4 acceptance, invalid/path-traversal rejection, PNG magic bytes, and idempotent reuse.
- [ ] Observe FAIL.
- [ ] Implement pure validation/path rules and on-demand PNG generation.
- [ ] Run targeted pytest → PASS.

### T3 — Static QR Serving (FR-4)

**Files:** Modify `backend/app/main.py`, `frontend/vite.config.ts`; test in `backend/tests/test_static_qr.py`.
**Interfaces:**
- Consumes: `settings.upload_dir`.
- Produces: `GET /static/qrcodes/{token}.png`; Vite dev proxy `/static` → `http://127.0.0.1:8000`.

- [ ] Write failing tests for valid PNG response, missing file → `404 not_found`, no import-time directory creation, and a `Settings(upload_dir=str(tmp_path / "qrcodes"))` case where the directory does not exist yet → `404 not_found`, not `500`.
- [ ] Observe FAIL.
- [ ] Implement `QRStaticFiles(StaticFiles)` with an `async def check_config()` override that raises Starlette `HTTPException(404)` for a missing directory; mount it in `create_app(settings)` at `/static/qrcodes` with `check_dir=False` (tests need no separate route mount override because `create_app` mounts `settings.upload_dir`).
- [ ] Add `server: { proxy: { '/static': 'http://127.0.0.1:8000' } }` to `frontend/vite.config.ts`; React components stay unchanged.
- [ ] Run targeted pytest → PASS.

**Day 1 Definition of Done:** one UUID4 token maps to one reusable PNG served over HTTP; no schema change; no commits.

---

## Day 2: Email, Delivery & Verification

### T4 — Email Composition & Resend Gateway (FR-5, FR-6)

**Files:** Modify `backend/app/core/email.py`; create `backend/app/gateways/resend.py`; test in `backend/tests/test_ticket_email.py`, `backend/tests/test_resend_gateway.py`.
**Interfaces:**
- Consumes: `Registration`, `Event`, `Settings`, PNG bytes.
- Produces: `EmailMessage`, `ResendEmailGateway.send`.

- [ ] Write failing tests for escaped details, `href` attribute escaping with `quote=True`, no double slash, `cid:qrcode`, static URL, attachment payload, placeholder-key short-circuit, and exception containment.
- [ ] Observe FAIL.
- [ ] Implement composer (`build_ticket_email(..., png_bytes: bytes)`) and gateway; keep `send_ticket_email` and its callers unchanged until T5 so mid-plan tests stay green.
- [ ] Run targeted pytest → PASS.

### T5 — Delivery Orchestration & Resend Reuse (FR-7, FR-8)

**Files:** Create `backend/app/services/ticket_delivery.py`; modify `backend/app/main.py`, `backend/app/api/public.py`, `backend/app/services/events.py`, `backend/tests/conftest.py`, `backend/tests/test_public_api.py`, `backend/tests/test_events_api.py`, `backend/tests/test_email_fallback.py`; tests in `backend/tests/test_ticket_delivery.py`.
**Interfaces:**
- Consumes: registration ID + optional event/owner context, settings, gateway, optional `Session`, optional `db_factory`.
- Produces: `EmailStatus`, updated `email_status`, `ResendOut`.

- [ ] Write failing tests for registration `201 pending` plus background update, `sent`/`failed`/`skipped`, no rollback, owner resend, and non-owner `404`.
- [ ] Write failing tests proving the background task uses injected `app.state.session_factory` or active `db_session` and never connects to `settings.database_url` (`unreachable.invalid:3306`).
- [ ] Write failing tests that: (a) `test_public_api.py`'s `public_client` passes `create_app(settings, session_factory=...)` bound to the test engine/session; (b) after `TestClient.post(...)` the HTTP JSON is still `pending` but the DB row is terminal (`skipped`/`sent`/`failed`) because background tasks run before the client returns; (c) `caplog.clear()` is called before the duplicate `409` request so QR URL logs from the first `201` do not trip `assert alice_qr not in caplog.text`; (d) resend tests seed canonical lowercase UUID4 tokens instead of `qr-uuid-1`/`qr-uuid-2`; (e) PNG I/O failure or an unexpected background exception yields `failed` with only `type(exc).__name__` logged and no re-raise after `201`.
- [ ] Observe FAIL.
- [ ] Implement `deliver_by_registration_id(registration_id, settings=None, db_factory=None, db=None, gateway=None)`, store `app.state.session_factory` in `create_app`, pass settings/factory from `Request`, guard the post-`201` background execution in a `try/except` that logs only `type(exc).__name__`, put `ensure_qr_png` inside `deliver_ticket`'s guarded block, and delegate WS4 resend to `ticket_delivery.deliver_ticket` after the existing owner checks. Retire `send_ticket_email` together with `services/events.py` and `test_email_fallback.py` callers in this task; update `test_email_fallback.py` to exercise the new delivery path or fold it into `test_ticket_delivery.py`.
- [ ] Run `.venv\Scripts\python -m pytest` → PASS.

### T6 — Full Verification (FR-9)

**Files:** No new production files; review all touched files including `README.md` and `frontend/vite.config.ts`.
**Interfaces:**
- Produces: green backend/frontend checks and clean working state.

- [ ] Confirm the `README.md` environment table matches `backend/.env.example`, and no test run created `backend/uploads/qrcodes/`.
- [ ] Run `.venv\Scripts\python -m pytest` → PASS.
- [ ] Run `npm.cmd run test`, `npm.cmd run lint`, `npm.cmd run build` → PASS.
- [ ] Run `git status` → no task commit.

**Day 2 Definition of Done:** full ticket delivery lifecycle works with mocked Resend; all checks green; no commits.
