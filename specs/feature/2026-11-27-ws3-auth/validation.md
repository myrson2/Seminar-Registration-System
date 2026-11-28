# WS3 Auth — Validation

**Feature folder:** `specs/feature/2026-11-27-ws3-auth/`
**Milestone:** M1 — Workstream WS3 (Auth: Organizer Google Login & Allowlist)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 0. Seams Under Test

| Seam | Catches | Misses |
|---|---|---|
| `check_allowlist(email, allowlist)` | Normalization bugs, casing bugs, empty list bypass logic | Invalid email format |
| `get_current_organizer` with mocked token verifier | Header extraction, unverified email checks, allowlist gating, DB upsert | Real Google cryptographic key rotation |
| `GET /api/auth/me` API Endpoint | Status code translation, JSON serialization of `{id, email}` | Network dropouts between client and server |
| Frontend `AuthProvider` & `ProtectedRoute` | Unauthenticated redirects, memory-only token state | Google OAuth consent screen cancellation |

## 1. Automated Test Matrix

| Test file | Coverage target | Key cases & invariants |
|---|---|---|
| `backend/tests/test_settings.py` | FR-1 | `ORGANIZER_ALLOWLIST` parsing and normalization |
| `backend/tests/test_auth_unit.py` | FR-2 | Pure allowlist evaluation with various email casings and whitespace |
| `backend/tests/test_auth_api.py` | FR-3, FR-4 | 401 on missing/bad/unverified token; 403 on allowlist rejection; idempotent upsert |
| `frontend/src/context/AuthContext.test.tsx` | FR-5, FR-6 | AuthProvider state changes, memory token access |
| `frontend/src/routes/routes.test.ts` | FR-7 | `/login` route existence, protected route redirection |
| `frontend/src/api/client.test.ts` | FR-6 | Bearer token header injection in typed `apiFetch` |

## 2. Reference Fixtures

```python
VALID_CLAIMS = {
    "uid": "google_uid_12345",
    "email": "organizer@example.com",
    "email_verified": True
}
UNVERIFIED_CLAIMS = {
    "uid": "google_uid_67890",
    "email": "unverified@example.com",
    "email_verified": False
}
DISALLOWED_CLAIMS = {
    "uid": "google_uid_99999",
    "email": "hacker@example.com",
    "email_verified": True
}
```

## 3. Mandatory Governance Compliance Matrix

| Rule ID | Invariant | Enforcement | Verification |
|---|---|---|---|
| Axiom 2 | Server-side verification on protected actions | `get_current_organizer` verified on every call | `test_auth_api.py` |
| Axiom 5 | Demo-scale simplicity | Direct Firebase Admin verification, no custom JWT issuer | Code inspection |
| Axiom 7 | Deployability by configuration | `ORGANIZER_ALLOWLIST`, `FIREBASE_SERVICE_ACCOUNT_JSON` env-only | `test_settings.py` |
| Axiom 8 | Tests are part of done | Test matrix covering all auth branches | Automated test suites |
| S1 | Firebase Auth only, organizer only | Only organizers authenticate; attendees anonymous | Specification & code review |
| S2 | Shared `get_current_organizer` dependency | Every protected route consumes `get_current_organizer` | `test_auth_api.py` |
| S3 | Identity only from verified claims | `uid` and `email` read only from verified token dict | `test_auth_api.py` |
| S4 | No tokens in DB, git, or localStorage | Tokens held in memory only, not persisted | Code review & tests |
| S10 | `ORGANIZER_ALLOWLIST` enforced | `check_allowlist` evaluated before DB upsert | `test_auth_api.py` |
| S12 | Public input normalized | Emails trimmed and lowercased | `test_auth_unit.py` |
| D3 | Unique constraints on `firebase_uid` and `email` | Idempotent upsert logic | `test_auth_api.py` |
| §5 | Error body shape & status codes | 401 `invalid_token`, 403 `organizer_not_allowed` | `test_auth_api.py` |

Not applicable to this feature: S5, S6, S7, S8, S9, S11; D1, D2, D4, D5, D6, D7, D8, D9, D10, D11.

## 4. Manual QA & Exploratory Runbook

1. Launch backend with `ORGANIZER_ALLOWLIST="organizer@example.com"`.
2. Send `GET /api/auth/me` without headers -> verify 401 `invalid_token`.
3. Launch frontend dev server with `npm.cmd run dev`.
4. Navigate to `/events` -> verify immediate redirection to `/login?next=%2Fevents`.
5. Click "Sign in with Google" with an allowed Google account -> verify successful login, redirect to `/events`, and email visible in header.
6. Click "Sign in with Google" with a disallowed Google account -> verify 403 error message displayed on login card.
7. Click "Sign Out" -> verify auth state clears from memory and user is redirected to `/login`.
