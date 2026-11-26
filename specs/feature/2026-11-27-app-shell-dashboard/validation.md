# App Shell & Dashboard — Validation

**Feature folder:** `specs/feature/2026-11-27-app-shell-dashboard/`
**Milestone:** M1 / Frontend UI (supersedes Landing Page UI hero/nav decisions)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

### 1. Automated Test Matrix
| Test file | FR / US | Key cases |
|---|---|---|
| `hero.test.ts` | FR-1 / US-1 | exactly one button, label `View the app`, targets |
| `nav.test.ts` | FR-2 / US-2 | nav placement, Sign in vs email + Sign Out, no Register |
| `redirect.test.ts` | FR-3 / US-2 | `/login?next=/events`, return path |
| `dashboard.test.ts` | FR-4, FR-5 / US-3, US-4 | centered empty state, only own rows |
| `client.test.ts` | FR-6 / US-4 | Bearer attachment, typed error |

Commands: `npm.cmd run test|lint|build`.

### 2. Reference Fixtures
- Signed-out nav: `Home`, `Events`, `Sign in`; signed-in: `organizer@example.com`, `Sign Out`.
- Hero: one button `View the app`; no `Create Event` / `View Events`.
- Empty events → centered Create Event; populated fixture includes two owners, only `organizer@example.com` rows expected.

### 3. Governance Compliance Matrix
| Rule ID | Invariant (verbatim) | Enforcement | Verification |
|---|---|---|---|
| S1 | Firebase Auth is the only authentication mechanism. Only organizers sign in (Google); attendees never authenticate. | Google Sign in only; no Register | `nav.test.ts` |
| S5 | Every organizer resource is ownership-checked. Non-owned resources return 404 to mask existence (IDOR prevention). | Server-scoped `GET /api/events`; no client-side merge | `dashboard.test.ts` |
| Axiom 6 | Least privilege. Attendees are anonymous; organizers see and modify only their own events. | No other-organizer list | `dashboard.test.ts` |
| Axiom 7 | Deployability by configuration. No environment-specific hardcoding; secrets live in env vars. | API base URL from env | `client.test.ts` |
| Axiom 8 | Tests are part of done. Critical invariants require automated coverage. | TDD + Vitest/build/lint | commands above |
| Milestone scope | M1 UI shell/dashboard; no cross-organizer discovery (M3) | Supersedes landing hero/nav only | acceptance checklist |

Not applicable: Axioms 1–5; S2–S4, S6–S12; D1–D11.

### 4. Manual QA Runbook
1. `/` shows one `View the app`; old two CTAs gone.
2. Signed out: click → `/login`; sign in with Google → `/events`.
3. Signed in: nav shows email + Sign Out; no Register anywhere.
4. Empty dashboard: centered Create Event, no other people's events.
5. Populated dashboard: only own event cards; build/lint/test green; no commits.
