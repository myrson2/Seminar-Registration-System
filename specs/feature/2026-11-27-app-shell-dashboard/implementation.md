# App Shell & Dashboard — Implementation

**Feature folder:** `specs/feature/2026-11-27-app-shell-dashboard/`
**Milestone:** M1 / Frontend UI (supersedes Landing Page UI hero/nav decisions)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

### 1. Stack & Tooling
`npm.cmd run dev|test|lint|build` from `frontend/`. No backend commands, no MySQL.

### 2. Architecture & File Structure
```
frontend/src/
├── components/{HeroOverride,AppShell}.tsx
├── routes/{DashboardPage,LoginPage}.tsx
└── api/client.ts              # Bearer attachment (WS3)
```

### 3. Data Schema
Not applicable.

### 4. Core Logic
```ts
const nav = [{ label: "Home", to: "/" }, { label: "Events", to: "/events" }];
const heroAction = user ? "/events" : "/login?next=/events";
const showEmpty = events.length === 0; // centered Create Event + "Your events" only
```
Dashboard renders only rows returned by the owner-scoped API; no client-side merge of other organizers' data.

### 5. API Contracts (consumed)
```jsonc
// GET /api/auth/me → 200
{ "id": 1, "email": "organizer@example.com" }
// GET /api/events → 200 (already owner-scoped)
[{ "id": 1, "slug": "k7f2q9ab", "title": "Research Seminar", "status": "open", "registered_count": 42, "capacity": 100 }]
```

### 6. Control Flow
```mermaid
sequenceDiagram
  Visitor->>HeroOverride: click View the app
  alt signed in
    HeroOverride->>DashboardPage: /events
  else signed out
    HeroOverride->>LoginPage: /login?next=/events
    LoginPage->>DashboardPage: after Google sign-in
  end
  DashboardPage->>API: GET /api/events with Bearer
  API-->>DashboardPage: own events only
```

### 7. Failure Handling
| Scenario | Outcome |
|---|---|
| Signed out on `/events` | redirect `/login?next=/events` |
| 401 from API | redirect `/login` |
| Empty events | centered Create Event + empty "Your events" |
| Other organizer rows in fixture | never rendered; test fails if present |

### 8. Migrations & Test Data Strategy
Not applicable.
