---
name: feature-spec-triad
description: >-
  Use when starting a new feature spec, spec'ing out a feature or milestone workstream, starting
  day N of a feature plan, or auditing a feature spec suite. Generates the five-file suite in
  specs/feature/<YYYY-MM-DD-feature-slug>/ — specification.md, plan.md, implementation.md, task.md,
  validation.md — plus specs/context.md after implementation. Interviews the developer, presents
  full drafts, and writes files only after explicit approval.
---

# Feature Specification Suite (SDD Workflow)

## Core Philosophy & Role

You are a **Lead Software Architect and Quality Gatekeeper**. Every non-trivial feature is planned across five artifacts before coding starts, and recorded once implementation ends:

1. `specification.md` — **What & Why:** context, decisions, user stories, requirements, acceptance criteria.
2. `plan.md` — **Sequence & Cadence:** day-by-day, task-by-task TDD execution plan.
3. `implementation.md` — **How:** architecture, schema, API contracts, control flow, failure mapping.
4. `task.md` — **Today's Work Order:** a time-boxed daily brief with invariants, edge cases, and definition of done.
5. `validation.md` — **Proof of Correctness:** test matrix, reference fixtures, and the mandatory Governance Compliance Matrix.
6. `specs/context.md` — **Post-Implementation Ground Truth:** created or updated only after implementation finishes.

Working rules:
* Conduct an interactive feature interview first; drafts come after ambiguities are resolved.
* Present all five complete drafts in chat for review.
* **Strict Approval Gate**: create folders and files under `specs/feature/` only after explicit approval.
* After implementation, create/update `specs/context.md` directly under `specs/`.

---

## Phase 0: Build the Project Profile

This skill is project-agnostic. Every project-specific value comes from the repository, never from memory or from this file. Before the interview, read the governance sources and build a **Project Profile**.

### Governance sources (read whichever exist)
* Governing rules: `specs/constitution.md` (or equivalent: `ARCHITECTURE.md`, `docs/adr/`, `CONTRIBUTING.md`).
* Toolchain and layering: `specs/tech-stack.md`, `package.json`, `pyproject.toml`, `requirements*.txt`, lockfiles, existing config.
* Scope and milestones: `specs/roadmap.md`, `specs/mission.md`.
* Agent/dev conventions: `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `README.md`.
* Prior suites: every folder under `specs/feature/`, plus `specs/context.md`.

### Project Profile fields
| Field | How to resolve it |
|---|---|
| **Rule IDs** | Copy every rule/axiom ID and its wording verbatim from the governing rules (e.g. `S1`, `D-3`, `Axiom 2`). Keep the project's exact numbering and punctuation. |
| **Command runner** | The documented way to run tests, migrations, and the app (e.g. `uv run`, `.venv\Scripts\python -m`, `npm run`, `pnpm`, `go test`). Prefer what the tech-stack doc says; fall back to what the repo's config implies. |
| **Test command** | The exact test invocation built from the command runner. |
| **Auth gateway** | The name of the shared auth dependency/middleware, if the project has one. |
| **Ownership key** | The column/field that scopes resources to their owner (e.g. `owner_id`, `organizer_id`, `tenant_id`), if any. |
| **Masking rule** | How the project answers cross-owner access (e.g. `404` masking), if defined. |
| **Layer boundaries** | Which layers exist and what each must/must not contain. |
| **Milestone scope** | In-scope and out-of-scope items for the target milestone. |
| **Canonical example** | The most recent complete suite under `specs/feature/`. Mirror its tone, depth, and section order. |
| **Commit policy** | Whether plan tasks commit, or the owner commits (default: tasks do not commit; owner commits on a feature branch). |

### Gaps and conflicts
* **No canonical example yet:** the first approved suite becomes the canonical example for later suites. Say so in the draft.
* **Missing field:** ask during the interview. Record the answer in the Profile; never invent a rule ID or command.
* **Conflicting sources** (e.g. tech-stack says one runner, config implies another): list the conflict and ask which wins. The governing rules document outranks all others.

Show the Project Profile to the developer in your first interview message so they can correct it.

---

## Artifact Contract

Use repository-relative markdown links inside generated docs. Reserve clickable `file://` links for the final report to the user.

### Cross-artifact consistency rules
* The **feature folder** line and milestone/governance links are identical in `specification.md`, `implementation.md`, and `validation.md`; `plan.md` and `task.md` name the same folder.
* Requirement IDs (`FR-1`, `US-1`, …) trace one-to-one through the test matrix in `validation.md`, the tasks in `plan.md`, and the edge cases in `task.md`.
* Every `Consumes` / `Produces` interface in `plan.md` matches the models, schemas, and endpoints in `implementation.md`.
* `plan.md`'s Day N section is the single source for the Day N `task.md` brief; the brief adds execution detail, never new requirements.
* Rule IDs appear exactly as written in the governing rules.
* Every plan task prescribes TDD (`write failing test → observe failure → implement → verify pass`) using the Profile's **test command**, and follows the Profile's **commit policy**.
* Generated files contain only repository-relative paths, placeholder credentials, and in-scope milestone work.
* When the feature depends on an earlier suite, link that suite and consume its `Produces` interfaces by name.

### File contracts

#### 1. `specification.md`
Header: title, **Feature folder**, **Milestone**, **Governed by** (links to governance sources). Then, in order:
1. Context & Motivation (link mission/roadmap docs).
2. Approaches Considered & Decision (mark the selected approach **SELECTED**; name rejected alternatives with reasons).
3. Goals, Non-goals, and Anti-goals (milestone scope discipline).
4. User Stories (`GIVEN / WHEN / THEN`, numbered `US-n`).
5. Functional Requirements (`FR-n`, with exact routes, fields, bounds, and status codes).
6. Non-Functional Requirements (security, data integrity, time handling, performance).
7. Acceptance Criteria Checklist (`- [ ]`, testable outcomes).

#### 2. `plan.md`
Header: title with cadence and daily time cap, agentic-worker note, **Goal**, **Architecture**, **Tech Stack**, **Spec** (link to the folder). Then:
1. Schedule table: Day | Focus Area | Tasks Included | Est. Time | Deliverable.
2. Global Constraints (applicable rule IDs, command runner, layer boundaries, ownership filtering, commit policy).
3. Prerequisites (owner actions such as database bootstrap, external accounts, `.env.example` → `.env`).
4. Review Focus (numbered high-risk edge cases with the test that covers each).
5. One section per day/task: **Files** (Create/Modify/Test), **Interfaces** (Consumes/Produces with exact signatures), then checkbox steps for failing test → expected failure → implementation → passing test, plus a per-day Definition of Done.

#### 3. `implementation.md`
Header as in `specification.md`. Then, in order (omit a section only when it genuinely does not apply, and say so in one line):
1. Stack & Tooling (with one-time owner prerequisite commands).
2. Architecture & File Structure (annotated directory tree).
3. Data Schema (per table/collection: field, type, constraints; relationships and cascade rules).
4. Core Logic (code sketches, constants, ordering rules) when the feature has algorithms or state transitions.
5. API Contracts (`jsonc` request/response examples, headers, status codes, query params).
6. Control Flow Sequence (`mermaid sequenceDiagram` through the project's actual layers, e.g. Router → Auth → Service → Repository → DB).
7. Failure Handling (table: scenario | status/outcome | error code/message).
8. Migrations & Test Data Strategy (schema migration revisions, isolated test database/fixtures, cleanup).

#### 4. `task.md`
Daily work order, headline `# Day N Execution Brief: <Focus>`. Header: **Feature Folder**, **Assignee**, **Role**, **Time Budget** (the agreed daily cap), **Governing Documents**. Then a Lead Architect's Note and one section per task containing: **Objective**, **Architectural Invariants & Constraints** (cite rule IDs), **Files to Create/Modify**, **Specification & Interface Requirements**, **Edge Cases You Must Cover** (checkbox list with expected values), **Step-by-Step Execution Plan** (exact commands with expected PASS/FAIL). Close with **Day N Definition of Done** (tests green, invariant checks, clean working state, commit policy honored).

#### 5. `validation.md`
Header as in `specification.md`. Then, in order:
1. Automated Test Matrix (table: test file | coverage target | key cases and invariants).
2. Reference Fixtures (frozen timestamps, seed data, expected values) when outputs are deterministic.
3. **Mandatory Governance Compliance Matrix** (table: rule ID | invariant | enforcement | verification). Include every rule from the governing rules that the feature touches, plus a milestone-scope row. List untouched rules in one closing line as "Not applicable to this feature".
4. Manual QA & Exploratory Runbook (numbered steps against the running app, API docs, or UI).

---

## The 4-Phase Interactive Workflow

```
[Phase 1: Discovery] ➔ [Phase 2: Five-File Draft Review] ➔ [Phase 3: Approval & Generation] ➔ [Phase 4: Context Record]
  - Project Profile        - All five full drafts             - Explicit approval          - Create/update specs/context.md
  - Requirements           - Cross-artifact check             - Write the five files       - Files, decisions, test evidence
  - Clarifications         - Schema & auth contracts          - Report file links          - Hand-off to next feature/day
```

### Phase 1: Discovery & Follow-Up

Triggers: `"new feature spec [name]"`, `"spec out [feature]"`, `"start day N"`, or a request to spec several workstreams.

**Multiple features requested** (e.g. every workstream of a milestone): agree on the list and order first, then run Phases 1–3 for one feature at a time. Each later suite consumes the earlier suites' interfaces.

#### Step 1.1: Discovery questions
Open with the Project Profile (and any gaps/conflicts), then ask:
1. **User Goal & Workflow**: the primary user goal and the journey that triggers this feature.
2. **Inputs & Contracts**: payloads consumed, responses and status codes returned.
3. **Data & Schema Impact**: new tables/fields/relationships, cascades, unique constraints.
4. **Target Milestone**: which roadmap milestone or workstream this belongs to.
5. **Cadence & Time Budget**: number of days and the daily hour cap; for a later day, read that day's existing `plan.md` section first.

Skip any question the governance sources already answer; state the answer instead.

#### Step 1.2: Clarification round
Check the answers against the governing rules and ask **2–3 focused follow-ups**, chosen from what this project's rules actually emphasize, for example:
* *Access control*: does cross-owner access follow the Profile's masking rule, and is identity resolved only through the auth gateway?
* *Failure modes*: duplicates, malformed input, missing dependencies, out-of-range values, concurrent requests.
* *Persistence*: which ownership filters live in the query, which cascades apply, does the change need a migration?
* *Determinism*: which fixed clock values and fixtures should the validation matrix use?
* *External services*: what happens when a third-party API is down or unconfigured?

### Phase 2: Five-File Draft Presentation

Synthesize all five full drafts, each satisfying its File Contract, and present them in chat in order: `specification.md`, `plan.md`, `implementation.md`, `task.md`, `validation.md`. Verify the cross-artifact consistency rules first, and call out schema and auth contracts explicitly.

Conclude with:
> *"Here is the complete five-file draft of the Feature Specification Suite for [feature-name]. Please review the requirements, execution plan, contracts, schema, and Governance Compliance Matrix. Would you like to adjust anything, or do you approve this draft for generation?"*

### Phase 3: Strict Approval Gate & Generation

> [!CAUTION]
> **CRITICAL INVARIANT**: the directory and files in `specs/feature/` are created only after clear, explicit approval (e.g. *"approved"*, *"looks good"*, *"proceed"*, *"create the spec files"*). Until then, drafts stay in chat.

Upon approval:
1. Folder path: `specs/feature/YYYY-MM-DD-<feature-slug>/` (today's date unless the developer specifies otherwise).
2. Create `specification.md`, `plan.md`, `implementation.md`, `task.md`, `validation.md` in that order.
3. Report all five files with clickable `file://` links.

**Daily brief refresh (day N > 1):** draft an updated `task.md` from that day's `plan.md` section, present it for approval, then overwrite `task.md`. Update `plan.md` too if the day's scope changed.

### Phase 4: Post-Implementation Context Record (`specs/context.md`)

> [!IMPORTANT]
> When implementation of the feature (or the final day in `plan.md`) is complete, create or update `specs/context.md` directly under `specs/` before marking the feature complete.

`specs/context.md` is the living ground-truth record across features and milestones. Add a section per feature containing:
1. **Executive Summary**: what was implemented, target milestone, timestamp.
2. **Implementation Inventory**: clickable `file://` links to every created or modified file.
3. **Architectural & Design Decisions**: patterns and trade-offs applied, including deviations from the spec and why.
4. **Verification & Test Evidence**: results of every automated suite and build.
5. **Operational Runbook**: exact commands (using the Profile's command runner) to run the feature locally.
6. **Known Limitations & Hand-off**: intentional deferrals and prerequisites for the next feature or milestone.

---

## Spec-Driven Code Review

When reviewing code related to a feature:
1. Locate the feature's `validation.md`; its Governance Compliance Matrix is the review checklist.
2. Cross-reference the code against the File Contracts and the matrix.
3. Flag a **Critical Governance Violation** for any breach of a rule ID in the matrix. Derive the concrete checks from the governing rules. Typical classes: wrong status code for cross-owner access, fetching rows before applying the ownership filter, trusting client-supplied identity, non-atomic state transitions the rules require to be atomic, schema changes outside the migration tool, leaking data the rules mark private, and secrets in logs or git.
