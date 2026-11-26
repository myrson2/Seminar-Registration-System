# Landing Page UI — Validation

**Feature folder:** `specs/feature/2026-11-26-landing-page-ui/`
**Milestone:** M1 / Frontend UI (consumes WS1 Foundation)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

### 1. Automated Test Matrix
| Test file | FR / US | Key cases |
|---|---|---|
| `src/routes/routes.test.ts` | FR-6 / US-2 | five paths; CTA targets `/events/new` and `/events` |
| `src/components/hero.test.ts` | FR-1–FR-3 / US-1 | grid tokens, button labels, local SVG path |
| `src/lib/apiClient.test.ts` | FR-7 / US-3 | `{code,message}` → typed `ApiError` |

Commands: `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run test` from `frontend/`.

### 2. Reference Fixtures
- Viewport: 1366×768 (no page scroll), 390×844 and 900×600 (stack + internal scroll).
- Buttons: `Create Event` → `/events/new`; `View Events` → `/events`.
- Error body: `{ "code":"validation_error", "message":"Invalid request" }` → `ApiError.code = "validation_error"`.
- Env: `VITE_API_BASE_URL=http://localhost:8000` placeholder only.

### 3. Governance Compliance Matrix
| Rule ID | Invariant (verbatim) | Enforcement | Verification |
|---|---|---|---|
| Axiom 5 | Demo-scale simplicity. No queues, caches, microservices, Docker, or premature abstraction in M1. | Vanilla CSS + local SVG; no UI framework | File inventory + manual QA |
| Axiom 7 | Deployability by configuration. No environment-specific hardcoding; secrets live in env vars. | `VITE_API_BASE_URL` from env placeholder | `frontend/.env.example` review |
| Axiom 8 | Tests are part of done. Critical invariants require automated coverage. | TDD cycles; Vitest + build + lint | `npm.cmd run test/build/lint` |
| S4 | No Firebase ID/refresh tokens, service-account JSON, Resend API keys, or database passwords are stored in MySQL, committed to git, or written to logs. | No secrets in frontend env; local asset only | secret scan in manual QA |
| S9 | CORS origins are configured from env and restricted to the deployed frontend origin. | API client reads base URL from env; backend CORS from WS1 | `apiClient.test.ts`, WS1 suite |
| Milestone scope | M1 landing page only; organizer screens deferred to WS3/WS4 | Placeholder pages, no auth/forms/data | Acceptance checklist |

Not applicable to this feature: Axioms 1, 2, 3, 4, 6; S1, S2, S3, S5, S6, S7, S8, S10, S11, S12; D1–D11.

### 4. Manual QA & Exploratory Runbook
1. `npm.cmd install` → `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run test` all green.
2. `npm.cmd run dev`; open `/` at 1366×768: logo header only, left copy + two left buttons, one right SVG, one-line footer, no page scroll.
3. Click both CTAs: labeled "Coming soon" placeholders; direct `/unknown` shows distinct `*` placeholder.
4. Resize to 390×844 and 900×600: columns stack, hero scrolls internally, nothing clipped.
5. Confirm no remote image requests, no secrets in `frontend/.env.example`, no commits.
