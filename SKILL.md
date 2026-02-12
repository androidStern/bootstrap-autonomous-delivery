---
name: bootstrap-autonomous-delivery
description: Set up a portable PRD-to-implementation orchestration system in any repository. Use when the user wants a repeatable workflow that locks docs (PRD, Stories, Technical Plan, API Surface, ADRs, Testing Blueprint, Roadmap), compiles roadmap JSON, and runs autonomous agent execution with quality gates, adversarial review, smoke checks, and per-subtask commits.
metadata:
  short-description: Bootstrap autonomous delivery system
---

# Bootstrap Autonomous Delivery System

## When to use this skill

Use this skill when a user asks to:
1. Turn planning docs into a complete implementation system.
2. Standardize architecture decisions before coding.
3. Run autonomous agent delivery with hard quality controls.
4. Reuse the same setup across multiple repositories.

## Outcomes

By the end, the target repository has:
1. A locked planning corpus.
2. A decision-grade ADR program with traceability.
3. A machine-readable roadmap JSON.
4. An autonomous orchestration workflow with strict gates.
5. Monitoring and visualization hooks for active runs.

## Core rules

1. Never reference repository-specific paths from this skill package.
2. Keep all templates and reference material inside this skill directory.
3. If required docs are missing, acquire them through the documented interview process before implementation.
4. Resolve architecture ambiguities before autonomous execution starts.
5. Fail closed on uncertain quality/smoke/review outcomes.

## Skill file map

Open these files as needed:
1. `references/system-components.md`
Use for architecture and component inventory.
2. `references/document-acquisition-protocol.md`
Use to gather and lock missing docs from the user.
3. `references/roadmap-schema.json`
Use when generating roadmap JSON and validating structure.
4. `references/templates/*`
Use to scaffold planning docs and ADR artifacts.
5. `scripts/scaffold-feature-docs.sh`
Use to create planning skeleton for a feature area.
6. `assets/smithers-orchestrator-template/`
Portable full Smithers implementation reference (workflow + gates + visualizer).
7. `scripts/install-smithers-template.sh`
Use to copy the full template into any target repository.
8. `references/package-scripts.template.json`
Use to wire package scripts in the target repository.
9. `references/smithers-reference-implementation.md`
Use for architecture-level understanding of the shipped Smithers reference stack.

## Execution workflow

### Phase 1: Inventory and gap detection

1. Ask the user for:
- target feature directory (example: `.planning/features/<feature-slug>`)
- desired stack/runtime choices
- autonomous vs approval-gated execution mode
2. Detect existing docs in the target directory.
3. Build a gap report listing missing or weak artifacts.

### Phase 2: Documentation acquisition and lock

1. If any required doc is missing/incomplete, run the protocol in `references/document-acquisition-protocol.md`.
2. Ask the question sets in the order specified by that protocol.
3. Write/update docs from templates as answers are provided.
4. Produce a lock summary with:
- hard decisions
- unresolved items
- FR coverage status
5. If unresolved architecture items remain, record them in `adr/OPEN-QUESTIONS.md` and stop implementation setup.

### Phase 3: ADR program setup

1. Create ADR index, ADR files, traceability matrix, and open-questions ledger.
2. Ensure every hard decision and critical FR maps to one or more ADRs.
3. Ensure ADR statuses are coherent (`Accepted`/`Superseded`).
4. Do not start implementation orchestration until `OPEN-QUESTIONS.md` is empty.

### Phase 4: Roadmap + machine schema

1. Write/update `Implementation-Roadmap.md` with:
- epics
- dependency-linked subtasks
- acceptance criteria
- required tests
- traceability tags
2. Generate `Implementation-Roadmap.v1.json` using a parser/compiler script.
3. Validate generated JSON against `references/roadmap-schema.json`.
4. Add execution hints per subtask:
- `requiresAgentBrowserSmoke`
- `qualityProfile`

### Phase 5: Orchestration setup

1. Install full template into target repo using `scripts/install-smithers-template.sh`.
2. Add package scripts from `references/package-scripts.template.json`.
Use `<orchestrator-dir>` placeholder replacement with the actual installation path.
3. Set environment variables for decoupling:
- `SMITHERS_ORCH_DIR`
- `SMITHERS_PLANNING_DOC_ROOT`
- `SMITHERS_ROADMAP_MD_PATH`
- `SMITHERS_ROADMAP_JSON_PATH`
- `SMITHERS_WORKFLOW_NAME`
- `SMITHERS_APP_URL`
- `SMITHERS_UI_SMOKE_SUBTASKS`
4. Confirm installed workflow implements:
- baseline capture
- discover-next-subtask cycle
- checkpointed test-first pipeline
- Ralph loop with quality/validation/review/smoke gates
- report + per-subtask commit

### Phase 6: Validation and operational readiness

Validate end-to-end:
1. No approval pauses when autonomous mode is requested.
2. Quality gate blocks new regressions but tolerates unchanged baseline debt.
3. UI-tagged subtasks require browser smoke evidence.
4. Adversarial review is mandatory and blocking.
5. Exactly one local commit per completed subtask.
6. Monitor and visualizer views can explain run state clearly.

## Expected deliverables in target repo

1. Planning corpus docs under the feature directory.
2. ADR folder with traceability and open-questions ledgers.
3. Roadmap markdown + roadmap JSON compiler output.
4. Orchestration scripts/components/config.
5. Operational scripts for run/resume/status/follow/visualize.

## Anti-patterns to reject

1. Starting implementation before docs are locked.
2. Hiding architecture decisions only in code comments.
3. Treating quality/smoke/adversarial checks as advisory.
4. Allowing sealed tests to change after red-test seal.
5. Auto-pushing commits during orchestration.
