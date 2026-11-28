# Day 1 Execution Brief: Config, QR PNG & Static Serving

**Feature Folder:** `specs/feature/2026-11-27-ws6-qr-email/`
**Assignee:** agentic worker · **Role:** Backend implementation, test-first
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [specification](./specification.md) · [plan](./plan.md) · [implementation](./implementation.md)

**Lead Architect's Note:** The database schema is unchanged. Filenames come only from canonical lowercase UUID4 tokens; no PII, paths, or secrets in filenames or logs. The only frontend edit today is the `frontend/vite.config.ts` dev proxy for `/static`; React components stay untouched. No Resend call today, no migration, no commits.

## Task T1 — Settings & Dependencies (FR-1, FR-2)

**Objective:** Expose env-driven ticket storage/base URL and pin required libraries.
**Invariants:** Axiom 7 (config-only), §8 env vars, D7 (no schema change).
**Files:** Modify `backend/app/core/config.py`, `backend/.env.example`, `README.md`, `backend/requirements.txt`, `backend/tests/conftest.py`; test in `backend/tests/test_settings.py`.

**Edge cases to cover:**
- [ ] `app_base_url` defaults to `"http://127.0.0.1:5173"` and existing `Settings(...)` fixtures still construct.
- [ ] `app_base_url = "http://127.0.0.1:5173/"` normalizes to `"http://127.0.0.1:5173"`.
- [ ] `app_base_url = "*"`, `"ftp://x"`, or a URL with `/path` → validation error.
- [ ] `upload_dir` defaults to `"uploads/qrcodes"` and accepts a custom path.
- [ ] `resend_api_key` and `resend_from` remain optional.
- [ ] `requirements.txt` contains qrcode 8.2, Pillow 13.0.0, resend 2.55.0.
- [ ] `conftest.py` passes `upload_dir=str(tmp_path / "qrcodes")`, so API tests never write real PNGs to `backend/uploads/qrcodes/`.
- [ ] `README.md` env table and `backend/.env.example` agree on `UPLOAD_DIR`, `RESEND_API_KEY`, `RESEND_FROM`, and `APP_BASE_URL` (WS6 column).

**Step-by-step execution plan:**
- [ ] Write failing tests.
- [ ] Run `.venv\Scripts\python -m pytest tests/test_settings.py` → FAIL.
- [ ] Implement fields with local default, validator, pins, env comments, and both `app_base_url="http://127.0.0.1:5173"` and `upload_dir=str(tmp_path / "qrcodes")` in `conftest.py`; sync the `README.md` env table.
- [ ] Install pinned dependencies: `uv pip install -r requirements-dev.txt --python .venv`.
- [ ] Re-run → PASS.

## Task T2 — QR Validation & PNG Generation (FR-3)

**Objective:** Map one canonical UUID4 token to one reusable PNG artifact.
**Invariants:** S8, D3, Axiom 5 (simple local disk).
**Files:** Create `backend/app/core/qr.py`, `backend/app/repositories/tickets.py`; test in `backend/tests/test_qr.py`.

**Edge cases to cover:**
- [ ] `550e8400-e29b-41d4-a716-446655440000` is accepted.
- [ ] Uppercase UUID, UUIDv1, `../../etc/passwd`, spaces, and empty token are rejected.
- [ ] `ensure_qr_png` creates `{token}.png` with PNG magic bytes.
- [ ] Second call reuses the file and does not overwrite mtime/content.
- [ ] No attendee name/email appears in filename or PNG bytes metadata.

**Step-by-step execution plan:**
- [ ] Write failing tests.
- [ ] Run targeted pytest → FAIL.
- [ ] Implement pure validation/path helpers, on-demand directory creation, and repository status helpers.
- [ ] Re-run → PASS.

## Task T3 — Static QR Serving (FR-4)

**Objective:** Serve generated PNGs without import-time filesystem side effects.
**Invariants:** Axiom 7, S9 (existing CORS middleware), D7.
**Files:** Modify `backend/app/main.py`, `frontend/vite.config.ts`; test in `backend/tests/test_static_qr.py`.

**Edge cases to cover:**
- [ ] `GET /static/qrcodes/{valid-token}.png` → `200 image/png`.
- [ ] Missing token file → `404 not_found`.
- [ ] `UPLOAD_DIR` points to a non-existent `tmp_path / "qrcodes"` subdirectory and the first request still returns `404 not_found` (not `500 internal_error`).
- [ ] App import does not create the upload directory.
- [ ] `create_app(settings)` mounts `settings.upload_dir`; no separate test route-mount override is needed.
- [ ] Vite dev server proxies `/static` to `http://127.0.0.1:8000` so the `:5173` static link works; React components unchanged.

**Step-by-step execution plan:**
- [ ] Write failing tests, including the missing-directory case.
- [ ] Run targeted pytest → FAIL.
- [ ] Define `QRStaticFiles(StaticFiles)` in `main.py` with an `async def check_config()` override that raises Starlette `HTTPException(404)` for a missing directory; mount it with `check_dir=False` at `/static/qrcodes`.
- [ ] Add `server.proxy['/static'] = 'http://127.0.0.1:8000'` to `frontend/vite.config.ts`.
- [ ] Re-run targeted pytest → PASS.

## Day 1 Definition of Done

- [ ] All three tasks are red → green in order.
- [ ] Targeted pytest suite passes.
- [ ] No schema change, no Resend call, no secrets in logs, no real `uploads/qrcodes` writes, no React component edits, no commits.
