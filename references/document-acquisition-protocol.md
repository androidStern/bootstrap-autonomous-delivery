# Documentation Acquisition Protocol

Use this protocol when planning docs are missing, partial, or contradictory.

## 1) Goal

Acquire and lock the full planning corpus required for autonomous delivery:
1. `PRD.md`
2. `Stories.md`
3. `Technical-Plan.md`
4. `API-Surface.md`
5. ADR set + traceability + open questions
6. `Testing-Blueprint.md`
7. `Implementation-Roadmap.md`

## 2) Operating rules

1. Ask in batches and confirm answers before drafting docs.
2. Use concrete IDs (`FR-xx`, `ST-xx`, `ADR-xxx`, `E#.#`).
3. Resolve contradictions explicitly; do not silently merge conflicting statements.
4. Do not proceed to implementation setup until architecture-level open questions are closed.

## 3) Intake batch (ask first)

Ask these questions first:
1. What is the feature name and target folder path for planning artifacts?
2. Which stack/runtime choices are mandatory vs optional?
3. Should orchestration run fully autonomous, approval-gated, or hybrid?
4. Are there hard non-goals or scope exclusions for v1?
5. What is the definition of done for starting implementation?

## 4) PRD acquisition batch

Collect and lock:
1. Product objective and user outcome.
2. Hard decisions (non-negotiable behavior).
3. Functional requirements with stable IDs.
4. Constraints (legal, privacy, platform, reliability).
5. Success metrics and launch criteria.

Ask exactly:
1. List the top 3 product outcomes this feature must deliver.
2. List every non-negotiable behavior as a numbered hard decision.
3. Provide functional requirements with IDs (format `FR-<number>`).
4. What constraints are mandatory (privacy/compliance/operational)?
5. What measurable launch criteria define v1 success?

Lock criteria:
1. Every requirement has an ID.
2. Hard decisions are explicit and testable.
3. No ambiguous terms left undefined.

## 5) Stories acquisition batch

Collect and lock:
1. Primary personas.
2. User stories with IDs (`ST-<id>`).
3. Acceptance criteria for each story.
4. Edge-case stories and failure paths.

Ask exactly:
1. Which user roles/personas are in scope for v1?
2. Provide stories with IDs and one-sentence intent each.
3. For each story, list acceptance criteria as testable bullet points.
4. Which negative/edge scenarios must be supported at launch?

Lock criteria:
1. Every story has at least one acceptance criterion.
2. Story scope aligns with PRD constraints.

## 6) Technical plan acquisition batch

Collect and lock:
1. System boundaries and deployment assumptions.
2. Core data model invariants.
3. Authn/authz constraints.
4. State machine and job semantics.
5. Reliability and observability minimums.

Ask exactly:
1. What are the layer boundaries (edge/app/domain/infra) and forbidden cross-layer imports?
2. What are the canonical entities, key fields, and uniqueness invariants?
3. What is the principal/capability authorization model?
4. What lifecycle transitions and scheduler semantics are mandatory?
5. What retry/idempotency/replay behavior is required?

Lock criteria:
1. Invariants are explicit and testable.
2. Boundary rules are implementation-enforceable.

## 7) API surface acquisition batch

Collect and lock:
1. Framework-agnostic command/query contracts.
2. Shared contract types.
3. Error taxonomy.
4. Compatibility/versioning rules.
5. Event schema stability policy.

Ask exactly:
1. What command APIs are normative (final names + intent)?
2. What query APIs are normative (final names + return views)?
3. Which shared contract types are public and stable?
4. What counts as additive vs breaking change?
5. What event-contract guarantees are required for downstream consumers?

Lock criteria:
1. APIs are normative, not illustrative.
2. Compatibility policy is explicit and enforceable.

## 8) ADR acquisition batch

Collect and lock:
1. ADR inventory and dependency order.
2. Chosen option + rejected alternatives (>=2 each).
3. Consequences, non-goals, revisit triggers.
4. Linked source sections.
5. Verifiable acceptance criteria.

Ask exactly:
1. Confirm the ADR inventory and IDs to publish.
2. For each ADR, what decision is mandatory for v1?
3. What two alternatives were rejected, and why?
4. What event would force ADR revisit?
5. Is any architecture decision still unresolved?

Lock criteria:
1. `TRACEABILITY.md` covers hard decisions and critical FRs.
2. `OPEN-QUESTIONS.md` is empty before implementation starts.

## 9) Testing blueprint acquisition batch

Collect and lock:
1. test layers and responsibilities.
2. CI gate policy by stage.
3. deterministic anti-flake controls.
4. privacy/ACL/lifecycle critical coverage.

Ask exactly:
1. What test layers are mandatory and what does each prove?
2. What commands run in pre-commit, PR gate, merge gate, nightly gate?
3. What determinism rules are required (clock freeze, IDs, retries)?
4. Which privacy/ACL/lifecycle tests are launch-critical?

Lock criteria:
1. Every critical requirement maps to at least one test layer.

## 10) Implementation roadmap acquisition batch

Collect and lock:
1. Epics and dependency graph.
2. Subtasks with IDs, acceptance criteria, required tests.
3. Traceability mapping (`ST-*`, `FR-*`).
4. Failure modes per epic.
5. Execution hints per subtask (`requiresAgentBrowserSmoke`, `qualityProfile`).

Ask exactly:
1. What epics should be executed, in dependency order?
2. For each epic, what subtasks are independently completable?
3. For each subtask, what acceptance criteria and tests are required?
4. Which FRs/stories does each subtask satisfy?
5. Which subtasks require browser smoke checks?

Lock criteria:
1. Dependency graph has no cycles.
2. Every critical FR appears in at least one subtask traceability tag.

## 11) Contradiction pass

After drafting all docs:
1. Compare PRD vs Stories vs Technical Plan vs API Surface vs ADRs.
2. Record conflicts in `OPEN-QUESTIONS.md`.
3. Resolve with user decisions.
4. Re-run until no unresolved architecture conflicts remain.

## 12) Final lock confirmation

Ask user for explicit lock confirmation with this checklist:
1. Source hierarchy accepted.
2. ADR set accepted.
3. Traceability complete.
4. Open questions empty.
5. Testing blueprint accepted.
6. Roadmap accepted.

Only after explicit lock confirmation should orchestration implementation proceed.
