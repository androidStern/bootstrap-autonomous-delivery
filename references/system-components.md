# Autonomous Delivery System Components

This document defines the architecture of a reusable planning-to-implementation system.

## 1) Source hierarchy

Lock this precedence order:
1. `PRD.md`
2. `Stories.md`
3. `Technical-Plan.md`
4. `API-Surface.md`
5. `adr/` (decision-grade ADR set)
6. `Testing-Blueprint.md`
7. `Implementation-Roadmap.md`

Conflict resolution:
1. Product behavior conflicts resolve to `PRD.md`.
2. Architecture/governance conflicts resolve to ADRs until reconciled.

## 2) Required artifacts

1. Planning docs: PRD, Stories, Technical Plan, API Surface.
2. ADR set with index, traceability matrix, and open-questions ledger.
3. Testing blueprint.
4. Implementation roadmap markdown.
5. Machine-readable roadmap JSON.
6. Orchestration code (workflow, pipeline, loop, schemas, prompts, agents).
7. Operational tooling (run/resume/status/follow/log/visualizer).

## 3) Orchestration topology

Core modules:
1. `workflow` entrypoint.
2. `discover-next-subtask` component.
3. `subtask pipeline` component.
4. `implementation loop` component (Ralph loop).
5. output schema registry.
6. roadmap loader + dependency resolver.
7. agent definitions.
8. prompt definitions.

## 4) Global run sequence

1. Capture baseline (type/lint/test and fingerprints).
2. Discover dependency-ready subtask.
3. Execute subtask pipeline.
4. Repeat until all subtasks are completed and committed.
5. Emit terminal run status.

## 5) Subtask pipeline sequence

1. `research`
2. `plan-architecture`
3. `approve-architecture` checkpoint (auto-record)
4. `plan-tests`
5. `approve-test-plan` checkpoint (auto-record)
6. `write-failing-tests`
7. `run-red-tests`
8. `seal-tests` checkpoint (auto-record)
9. `implementation-loop`
10. `report`
11. `commit-subtask`

## 6) Ralph loop completion conditions

All must pass:
1. quality gate
2. validation
3. standard review
4. adversarial review
5. smoke gate (when required)

## 7) Hard gate semantics

### Delta quality gate
1. New type/lint/test fingerprints are blocking.
2. Unchanged baseline debt is tolerated and logged.
3. Parsing ambiguity is fail-closed.

### Adversarial review
1. Mandatory and blocking.
2. Must reject architecture drift, privacy leaks, ACL bypass, lifecycle bugs, and reward-hacking.

### Smoke gate
1. Required for UI-tagged subtasks.
2. Must produce browser evidence (URL check, snapshot or equivalent).

### Commit gate
1. One local commit per completed subtask.
2. Never push.
3. Block if any hard gate failed.

## 8) Output contract discipline

1. Each node writes to a typed schema output.
2. Agent responses must match requested schema exactly.
3. Disallow extra top-level fields unless explicitly requested.
4. Node output mismatch should fail fast and loop/retry according to policy.

## 9) Execution readiness checklist

1. All critical FRs map to ADRs and roadmap subtasks.
2. `OPEN-QUESTIONS.md` is empty.
3. Roadmap JSON validates.
4. Baseline capture works.
5. Quality gate blocks new regressions.
6. Adversarial review blocks weak implementations.
7. UI subtasks cannot pass without smoke evidence.
8. Per-subtask commit policy is enforced.
9. Monitoring and visualization expose actionable run state.
