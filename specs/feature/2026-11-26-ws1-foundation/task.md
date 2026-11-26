# Day 2 Execution Brief: Tooling, Database Plumbing & Frontend

**Feature Folder:** `specs/feature/2026-11-26-ws1-foundation/`
**Assignee:** Developer (owner)
**Role:** Fullstack engineer
**Time Budget:** 3h (hard cap 4h)
**Governing Documents:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [specification](./specification.md) · [plan](./plan.md) · [implementation](./implementation.md)

## Lead Architect's Note

Today completes the foundation layer. You will establish the test-database safety guard, initialize Alembic without any active migrations, scaffold the Vite + React frontend with strict TypeScript settings, implement the typed API client, and document the complete local setup in the `README.md`. Follow TDD: every unit begins with a red test.

## T7 — Test-database guard

**Objective:** prevent accidental test execution against real or production databases.
**Invariants:** D7 (safe database bounds), FR-9.
**Files:** `backend/tests/support/__init__.py`, `backend/tests/support/db_guard.py`, `backend/tests/test_db_guard.py`.
**Requirements:** FR-9, US-5.
**Edge cases:**
- [ ] exact match `seminar_registration_test` accepted.
- [ ] prefix / suffix variations (`seminar_registration`, `seminar_registration_test_old`, `prod_seminar_registration_test`) rejected.
- [ ] unparseable / empty / missing database rejected.
**Steps:** failing test -> implement `assert_test_database_url` via `make_url` -> verify PASS. Pure function without database connectivity.

## T8 — DB plumbing & Alembic

**Objective:** lazy database session plumbing and zero-revision Alembic configuration.
**Invariants:** D1, D7, S4 (no credentials in alembic.ini), FR-7, FR-8.
**Files:** `backend/app/db/__init__.py`, `backend/app/db/base.py`, `backend/app/db/session.py`, `backend/alembic.ini`, `backend/migrations/env.py`, `backend/migrations/script.py.mako`, `backend/migrations/versions/.gitkeep`, `backend/tests/test_alembic_config.py`.
**Requirements:** FR-7, FR-8.
**Edge cases:**
- [ ] `alembic.ini` has empty `sqlalchemy.url`.
- [ ] `migrations/env.py` dynamically injects `get_settings().database_url` and references `Base.metadata`.
- [ ] `alembic heads` reports 0 revisions.
**Steps:** failing test -> initialize migrations -> customize `env.py` -> implement `base.py` / `session.py` -> verify pytest and `alembic heads` PASS.

## T9 — Frontend scaffold & API client

**Objective:** Vite + React + TS setup with typed API client and placeholder routing.
**Invariants:** FR-11, FR-12, US-6.
**Files:** `frontend/` (Vite template), `.npmrc`, `frontend/.env.example`, `frontend/src/api/client.ts`, `frontend/src/api/client.test.ts`, `frontend/src/routes/Home.tsx`, `frontend/src/routes/PublicEventPlaceholder.tsx`, `frontend/src/routes/NotFound.tsx`, `frontend/src/App.tsx`, `frontend/src/main.tsx`.
**Requirements:** FR-11, FR-12.
**Edge cases:**
- [ ] 200 JSON returns typed data.
- [ ] 409 / error status with envelope returns typed `ApiError(status, code, message, details)`.
- [ ] non-JSON error returns `unknown_error`.
- [ ] fetch reject / network failure returns status 0 `network_error`.
**Steps:** scaffold via `npm.cmd create vite@latest frontend` -> install exact deps (`vitest`, `react-router`) -> test-drive `client.ts` -> implement routes -> verify `npm.cmd run lint`, `npm.cmd run test`, `npm.cmd run build` all PASS.

## T10 — README

**Objective:** end-to-end setup guide for the repo.
**Invariants:** Axiom 7, §7, FR-14.
**Files:** `README.md`.
**Requirements:** FR-14, US-1.
**Edge cases:**
- [ ] prerequisites, backend commands (`uv venv`, `pytest`), frontend commands (`npm.cmd install`, `npm.cmd run dev`), env vars table, spec references all accurately documented.

## Day 2 Definition of Done

- [ ] Backend pytest suite (all tests including guard & alembic config) green.
- [ ] Frontend vitest test green.
- [ ] Frontend lint (`npm.cmd run lint`) and build (`npm.cmd run build`) green.
- [ ] `alembic heads` exits 0 with no active revisions.
- [ ] Clean `git status` apart from intended files.
