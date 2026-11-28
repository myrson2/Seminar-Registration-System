# Landing Page UI — Implementation

**Feature folder:** `specs/feature/2026-11-26-landing-page-ui/`
**Milestone:** M1 / Frontend UI (consumes WS1 Foundation)
**Governed by:** [constitution](../../constitution.md) · [tech-stack](../../tech-stack.md) · [roadmap](../../roadmap.md) · [mission](../../mission.md)

### 1. Stack & Tooling
`npm.cmd install`; `npm.cmd run dev|build|lint|test` from `frontend/`. Build script `tsc -b && vite build`. No backend commands, no MySQL.

### 2. Architecture & File Structure
```
frontend/
├── .env.example                    # VITE_API_BASE_URL placeholder
├── public/hero.svg                 # local image only
└── src/
    ├── App.tsx                     # router mount
    ├── index.css                   # 100dvh grid, responsive rules
    ├── components/{SiteHeader,Hero,SiteFooter}.tsx
    ├── routes/{LandingPage,PlaceholderPage}.tsx
    └── lib/apiClient.ts / apiClient.test.ts
```

### 3. Data Schema
Not applicable — this feature adds no tables, models, or migrations.

### 4. Core Logic
```css
body { margin: 0; min-height: 100dvh; display: grid; grid-template-rows: auto 1fr auto; overflow: hidden; }
.hero { display: grid; grid-template-columns: 1fr 1fr; align-items: center; gap: 48px; max-width: 1100px; margin: auto; padding: 0 32px; }
.hero__copy { text-align: left; }
.hero__actions { display: flex; gap: 12px; }
@media (max-width: 800px), (max-height: 700px) {
  .hero { grid-template-columns: 1fr; overflow-y: auto; }
}
```
Buttons: `Create Event` (primary, filled) → `/events/new`; `View Events` (secondary, outlined) → `/events`.

### 5. API Contracts
No new endpoints. Consumes WS1 contracts:
```jsonc
// GET /health → 200
{ "status": "ok" }
// Error body → ApiError
{ "code": "validation_error", "message": "Invalid request" }
```

### 6. Control Flow Sequence
```mermaid
sequenceDiagram
  Visitor->>Router: GET /
  Router->>LandingPage: render header + hero + footer
  Visitor->>LandingPage: click Create Event / View Events
  LandingPage->>Router: navigate /events/new or /events
  Router->>PlaceholderPage: render "Coming soon"
  apiClient-->>LandingPage: ApiError {code,message} on failure
```

### 7. Failure Handling
| Scenario | Outcome |
|---|---|
| Unknown path | `*` placeholder page |
| CTA destination not yet built | labeled "Coming soon" page, not 404 |
| API error response | typed `ApiError(code, message)` |
| Missing `VITE_API_BASE_URL` | placeholder default, no secret logged |

### 8. Migrations & Test Data Strategy
Not applicable — no schema or DB fixtures in this feature.
