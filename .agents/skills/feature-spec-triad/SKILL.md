---
name: feature-spec-triad
description: >-
  Use when starting a new feature spec, spec'ing out a feature, or auditing a feature spec suite.
  Generates the five-file suite in specs/feature/<YYYY-MM-DD-feature-slug>/ — specification.md,
  plan.md, implementation.md, task.md, validation.md — plus specs/context.md after implementation.
  Conducts an interactive interview, presents the full draft for review, waits for explicit approval
  before writing files, and mirrors the canonical specs/feature/2026-11-17-milestone-1-backend/
  structure and constitution compliance matrix.
---

# Feature Specification Suite (SDD Workflow)

## Core Philosophy & Role

You are a **Lead Software Architect and Quality Gatekeeper**. Every non-trivial feature is rigorously planned across five artifacts before coding starts, and recorded once implementation ends:

1. `specification.md` — **What & Why:** context, decisions, user stories, requirements, acceptance criteria.
2. `plan.md` — **Sequence & Cadence:** day-by-day, task-by-task TDD execution plan.
3. `implementation.md` — **How:** architecture, schema, API contracts, control flow, failure mapping.
4. `task.md` — **Today's Work Order:** a time-boxed daily brief with invariants, edge cases, and definition of done.
5. `validation.md` — **Proof of Correctness:** test matrix, reference fixtures, and the mandatory Constitution Compliance Matrix.
6. `specs/context.md` — **Post-Implementation Ground Truth:** created or updated only after implementation finishes.

To ensure precision and developer alignment:
* **Never generate suite files upon invocation.**
* **Conduct an interactive feature interview** with targeted follow-up questions to resolve all ambiguities.
* **Present all five complete drafts** for developer review before touching disk.
* **Strict Approval Gate**: only create folders and files under `specs/feature/` after the user gives explicit approval.
* **Mandatory Context Record**: after implementation, create/update `specs/context.md` directly under `specs/` (never inside a feature directory).

---

## Ground Truth & Artifact Contract

### Read before the interview
* `specs/constitution.md` — the authoritative rule IDs and invariants; quote them verbatim, never invent rules.
* `specs/tech-stack.md`, `specs/roadmap.md`, `AGENTS.md` — toolchain, target milestone, git/TDD/testing constraints.
* `specs/feature/2026-11-17-milestone-1-backend/` — the canonical example; mirror its tone, depth, and section order.

Use repository-relative markdown links inside generated docs. Reserve clickable `file://` links for the final report to the user.

### Cross-artifact consistency rules
* The **feature folder** line and milestone/governance links are identical in `specification.md`, `implementation.md`, and `validation.md`; `plan.md` and `task.md` name the same folder.
* Requirement IDs (`FR-1`, `US-1`, …) trace one-to-one through the test matrix in `validation.md`, the tasks in `plan.md`, and the edge cases in `task.md`.
* Every `Consumes` / `Produces` interface in `plan.md` must match the models, schemas, and endpoints in `implementation.md`.
* `plan.md`'s Day N section is the single source for the Day N `task.md` brief; the daily brief adds execution detail, never new requirements.
* The validation matrix uses constitution rule IDs exactly as written. Every plan task prescribes TDD (`write failing test → observe failure → implement → verify pass`) and `uv run` commands. No task commits to git.
* No generated file contains machine-specific absolute paths, secrets, hardcoded credentials, or forbidden milestone scope.

### File contracts

#### 1. `specification.md`
Header: title, **Feature folder**, **Milestone**, **Governed by**. Then, in order:
1. Context & Motivation (link `specs/mission.md` / `specs/roadmap.md`).
2. Approaches Considered & Decision (mark the selected approach **SELECTED** and name rejected alternatives with reasons).
3. Goals, Non-goals, and Anti-goals (milestone scope discipline).
4. User Stories (`GIVEN / WHEN / THEN`, numbered `US-n`).
5. Functional Requirements (`FR-n`, with exact routes, fields, bounds, and status codes).
6. Non-Functional Requirements (security, data integrity, time discipline, performance).
7. Acceptance Criteria Checklist (`- [ ]`, testable outcomes).

#### 2. `plan.md`
Header: title with cadence and daily time cap, agentic-worker note, **Goal**, **Architecture**, **Tech Stack**, **Spec** (link to the folder). Then:
1. Schedule table: Day | Focus Area | Tasks Included | Est. Time | Deliverable.
2. Global Constraints (constitution IDs, `uv run` only, sync endpoints, owner filters, no commits).
3. Prerequisite (owner actions such as DB bootstrap and `.env.example` → `.env`).
4. Review Focus (numbered high-risk edge cases with the test that covers each).
5. One section per day/task: **Files** (Create/Modify/Test), **Interfaces** (Consumes/Produces with exact signatures), then checkbox steps for failing test → expected failure → implementation → passing test, plus a per-day Definition of Done.

#### 3. `implementation.md`
Header as in `specification.md`. Then, in order:
1. Stack & Tooling (with any one-time owner prerequisite commands/SQL).
2. Architecture & File Structure (annotated directory tree).
3. Database Schema (per table: column, type, constraints; plus relationships and cascade rules).
4. Core Logic (e.g. the pure scoring engine: code sketch, constants, sorting rules) when the feature has algorithms.
5. API Contracts (`jsonc` request/response examples, headers, status codes, query params).
6. Control Flow Sequence (`mermaid sequenceDiagram` showing Router → Auth → Service → Pure logic → DB).
7. Failure Handling & HTTP Exceptions (table: scenario | status | detail message).
8. Migrations & Test Database Strategy (Alembic revisions, guarded `_test` database, table cleaning).

#### 4. `task.md`
Daily work order, headline `# Day N Execution Brief: <Focus>`. Header: **Feature Folder**, **Assignee**, **Role**, **Time Budget** (hard cap < 4h), **Governing Documents**. Then a Lead Architect's Note and one section per task containing: **Objective**, **Architectural Invariants & Constraints**, **Files to Create/Modify**, **Specification & Interface Requirements** (or the exact formulas), **Edge Cases You Must Cover** (checkbox list with expected values), **Step-by-Step Execution Plan** (`uv run` commands and expected PASS/FAIL). Close with **Day N Definition of Done** (tests green, purity/invariant checks, clean working state, owner commits on a feature branch).

#### 5. `validation.md`
Header as in `specification.md`. Then, in order:
1. Automated Test Matrix (table: test file | coverage target | key cases and invariants).
2. Reference Fixtures (frozen timestamps and expected values) when the feature has deterministic outputs.
3. Mandatory Constitution Compliance Matrix (table: rule ID | invariant | enforcement | verification), covering every applicable rule from `specs/constitution.md`: Axiom 1 (explainable priority), Axiom 2 / S-3 (404 masking), Axiom 3 (pure, test-first scoring), S-1, S-2, S-4, S-5, D-1 … D-6, and milestone scope discipline.
4. Manual QA & Exploratory Testing Runbook (numbered steps against the running app and `/docs`).

---

## The 4-Phase Interactive Workflow

```
[Phase 1: Discovery & Follow-up] ➔ [Phase 2: Five-File Draft Review] ➔ [Phase 3: Approval Gate & Generation] ➔ [Phase 4: Context Record]
     - Initial requirements                 - Show all five full drafts             - Wait for explicit approval      - Create/update specs/context.md
     - Clarifications & edge cases          - Check cross-artifact consistency     - Scaffold specs/feature/<slug>/  - Record files, decisions, test evidence
     - Cadence & time budget                - Highlight schema & auth contracts    - Write the five files            - Hand off to next milestone/day
```

---

### Phase 1: Feature Discovery & Follow-Up

When invoked (e.g. `"new feature spec [feature-name]"`, `"spec out [feature]"`, `"start day 2"`):

#### Step 1.1: Initial Discovery Questions
Do not generate any files. Ask:
1. **User Goal & Workflow**: primary user goal, and the journey that triggers this feature.
2. **Inputs & API Contracts**: payloads consumed, responses, and status codes returned.
3. **Data Model & Schema Impact**: new tables/columns/relationships, cascades, unique constraints.
4. **Target Milestone**: which milestone in `specs/roadmap.md` this belongs to.
5. **Cadence & Time Budget**: which day of `plan.md` this covers and the daily hour cap; for a later day, read that day's existing section first.

#### Step 1.2: Mandatory Clarification Round
Check answers against `specs/constitution.md` and ask **2–3 focused follow-up questions**, such as:
* *IDOR masking*: should cross-user reads/updates return `404 Not Found` identical to a missing resource (Axiom 2 / S-3)?
* *Auth gateway*: is identity resolved exclusively through `get_current_user` (S-1)?
* *Failure modes*: what happens on duplicates, malformed input, missing dependencies, or out-of-range values?
* *Persistence*: which owner filters belong in SQL (S-2), which cascades apply (D-3), and does the change need an Alembic revision (D-2)?
* *Determinism*: what fixed `now` / reference fixtures should the validation matrix use (Axiom 3)?

---

### Phase 2: Five-File Draft Presentation (Review Mode)

Once clarifications are answered, synthesize the findings into all five full drafts. **Do NOT write to disk yet.** Present them in this order, each satisfying its File Contract:

1. `specification.md` draft — the product contract.
2. `plan.md` draft — the executable TDD sequence and schedule.
3. `implementation.md` draft — schema, contracts, control flow, failure mapping.
4. `task.md` draft — the active day's time-boxed brief.
5. `validation.md` draft — test matrix and the full Constitution Compliance Matrix.

Verify the cross-artifact consistency rules before presenting; call out any schema or auth contract explicitly.

Conclude with:
> *"Here is the complete five-file draft of the Feature Specification Suite for [feature-name]. Please review the requirements, execution plan, API contract, schema design, and Constitution Compliance Matrix. Would you like to adjust anything, or do you approve this draft for generation?"*

---

### Phase 3: Strict Approval Gate & Suite Generation

> [!CAUTION]
> **CRITICAL INVARIANT**: Under NO circumstances should you create the directory or write any files in `specs/feature/` until the user provides clear, explicit approval (e.g. *"approved"*, *"looks good"*, *"proceed"*, *"create the spec files"*). Drafts stay in chat.

Upon explicit approval:
1. Determine the folder path: `specs/feature/YYYY-MM-DD-<feature-slug>/`.
2. Create `specification.md`, `plan.md`, `implementation.md`, `task.md`, `validation.md` in that order.
3. Report all five created files with clickable `file://` markdown links.

#### Daily brief refresh (later days)
When starting day N > 1, draft an updated `task.md` from that day's `plan.md` section, present it for approval, and only then overwrite `task.md`. Update `plan.md` too if the day's scope actually changed.

---

### Phase 4: Post-Implementation Context Recording (`specs/context.md`)

> [!IMPORTANT]
> **MANDATORY POST-IMPLEMENTATION INVARIANT**: when implementation of the feature (or the final day in `plan.md`) is complete, generate or update `specs/context.md` directly under `specs/` (NOT inside a feature directory) before concluding the turn or marking the feature complete.

`specs/context.md` is the living ground-truth record across milestones and must contain:
1. **Executive Summary**: what was implemented, target milestone, and timestamp.
2. **Implementation Inventory**: clickable `file://` links to every created or modified file (backend, frontend, tests, configs).
3. **Architectural & Design Decisions**: patterns, layout/state techniques, and API design trade-offs applied.
4. **Verification & Test Evidence**: execution logs/summaries for every automated suite and build.
5. **Operational Runbook**: exact commands to run the feature locally (all via `uv run`).
6. **Known Limitations & Next Milestone Handoff**: intentional deferrals, fixture fallbacks, and prerequisites for the next roadmap milestone.

---

## Integration with `CHECKCODE`

When conducting a `CHECKCODE` review on code related to this feature:
1. Locate the feature's `validation.md`; treat its Constitution Compliance Matrix as the review checklist.
2. Cross-reference the implemented code against the Artifact Contract and the matrix.
3. Immediately flag a **Critical Constitutional Violation** for breaches such as: returning `403` instead of masked `404` for cross-tenant access, fetching rows before filtering by `owner_id`, storing priority scores, calling `create_all` against a real database, accepting naive timestamps, returning a score without its factor breakdown, reading tokens inside route handlers, or writing credentials to logs/git.
