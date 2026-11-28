# WS3 Auth — Implementation

**Feature folder:** `specs/feature/2026-11-27-ws3-auth/`
**Milestone:** M1 — Workstream WS3 (Auth: Organizer Google Login & Allowlist)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

## 1. Stack & Tooling

```powershell
# In backend/
uv pip install firebase-admin==7.8.0 --python .venv
.venv\Scripts\python -m pytest tests/test_auth_api.py

# In frontend/
npm.cmd install firebase@13.4.0 --save-exact
npm.cmd run test
npm.cmd run lint
npm.cmd run build
```

## 2. Architecture & File Structure

```text
backend/
├── app/
│   ├── core/
│   │   ├── config.py           # firebase_service_account_json, organizer_allowlist
│   │   ├── firebase.py         # lazy get_firebase_app(), verify_firebase_token()
│   │   └── auth.py             # check_allowlist(), get_current_organizer()
│   ├── api/
│   │   ├── errors.py           # STATUS_BY_CODE["organizer_not_allowed"] = 403
│   │   └── auth.py             # GET /api/auth/me
│   └── models/organizer.py     # Organizer table mapping
└── tests/
    ├── test_settings.py        # allowlist settings tests
    ├── test_auth_unit.py       # check_allowlist pure tests
    └── test_auth_api.py        # GET /api/auth/me & dependency tests

frontend/
├── .env.example                # VITE_FIREBASE_* placeholders
├── src/
│   ├── lib/
│   │   ├── firebase.ts         # Firebase client SDK setup
│   │   └── apiClient.ts        # Typed fetch client with Bearer support
│   ├── context/
│   │   └── AuthContext.tsx     # useAuth() hook, memory-only token
│   ├── components/
│   │   ├── SiteHeader.tsx      # Email & Sign Out account bar
│   │   └── ProtectedRoute.tsx  # Auth redirect guard
│   └── routes/
│       ├── LoginPage.tsx       # /login with Google popup
│       └── ...
```

## 3. Data Schema

Consumes `organizers` table from WS2:
```sql
CREATE TABLE organizers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    firebase_uid VARCHAR(128) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

## 4. Core Logic Sketches

```python
# app/core/auth.py
def check_allowlist(email: str, allowlist: list[str]) -> bool:
    if not allowlist:
        return True
    return email.strip().lower() in {e.strip().lower() for e in allowlist}

def get_current_organizer(
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Organizer:
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="invalid_token")
    
    token = auth_header[7:].strip()
    try:
        claims = verify_firebase_token(token)
    except Exception:
        raise HTTPException(status_code=401, detail="invalid_token")
        
    if not claims.get("email_verified"):
        raise HTTPException(status_code=401, detail="invalid_token")
        
    raw_email = claims.get("email", "")
    email = raw_email.strip().lower()
    uid = claims.get("uid", "")
    
    if not check_allowlist(email, settings.organizer_allowlist):
        raise DomainError("organizer_not_allowed", "Organizer email is not in the allowlist")
        
    # Idempotent upsert
    organizer = db.scalar(select(Organizer).where(Organizer.firebase_uid == uid))
    if organizer:
        if organizer.email != email:
            organizer.email = email
            db.commit()
    else:
        organizer = Organizer(firebase_uid=uid, email=email)
        db.add(organizer)
        db.commit()
        db.refresh(organizer)
        
    return organizer
```

## 5. API Contracts

```jsonc
// GET /api/auth/me
// Headers: Authorization: Bearer <valid_token>
// Response 200:
{
  "id": 1,
  "email": "organizer@example.com"
}

// Response 401 (Missing, invalid token, or unverified email):
{
  "code": "invalid_token",
  "message": "Invalid or missing authentication token"
}

// Response 403 (Email not in ORGANIZER_ALLOWLIST):
{
  "code": "organizer_not_allowed",
  "message": "Organizer email is not in the allowlist"
}
```

## 6. Control Flow Sequence

```mermaid
sequenceDiagram
    participant User as Organizer Browser
    participant Client as Frontend (AuthContext)
    participant Google as Firebase Google Auth
    participant API as FastAPI (/api/auth/me)
    participant Dep as get_current_organizer
    participant DB as MySQL (organizers)

    User->>Client: Click "Sign In with Google"
    Client->>Google: signInWithPopup()
    Google-->>Client: User credentials + ID token
    Client->>API: GET /api/auth/me (Bearer <token>)
    API->>Dep: resolve dependency
    Dep->>Dep: verify token & email_verified
    Dep->>Dep: check_allowlist(email)
    alt not in allowlist
        Dep-->>User: 403 organizer_not_allowed
    else allowed
        Dep->>DB: upsert Organizer(firebase_uid, email)
        DB-->>Dep: organizer record
        Dep-->>API: organizer instance
        API-->>Client: 200 { id, email }
        Client-->>User: Redirect to dashboard / requested page
    end
```

## 7. Failure Handling

| Scenario | Status | Code | Message |
|---|---|---|---|
| Missing `Authorization` header | 401 | `invalid_token` | `Invalid or missing authentication token` |
| Malformed Bearer header | 401 | `invalid_token` | `Invalid or missing authentication token` |
| Expired / invalid token signature | 401 | `invalid_token` | `Invalid or missing authentication token` |
| `email_verified == False` | 401 | `invalid_token` | `Invalid or missing authentication token` |
| Email not in `ORGANIZER_ALLOWLIST` | 403 | `organizer_not_allowed` | `Organizer email is not in the allowlist` |
| Firebase unconfigured in backend | 500 | `internal_error` | `Internal server error` |
| Unauthenticated client visiting protected route | — | Client redirect | Redirect to `/login?next=...` |
