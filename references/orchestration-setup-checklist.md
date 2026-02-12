# Orchestration Setup Checklist

Use this checklist to install the autonomous execution runtime in a target repository.

## 1) Directory layout to create

```text
scripts/<orchestrator-name>/
  workflow.tsx
  agents.ts
  system-prompts.ts
  outputs.ts
  smithers.ts
  roadmap-schema.ts
  roadmap.ts
  build-roadmap-json.ts
  monitor.sh
  run.sh
  components/
    DiscoverNextSubtask.tsx
    SubtaskPipeline.tsx
    ImplementationLoop.tsx
  visualizer/
    server.ts
    <client files>
```

## 2) Script surface in package.json

1. `orchestrator:roadmap:build`
2. `orchestrator:run`
3. `orchestrator:resume`
4. `orchestrator:run:fullauto`
5. `orchestrator:resume:fullauto`
6. `orchestrator:list`
7. `orchestrator:status`
8. `orchestrator:frames`
9. `orchestrator:log`
10. `orchestrator:follow`
11. `orchestrator:viz`

## 3) Output tables to register

1. discover
2. baseline
3. research
4. architecturePlan
5. approval
6. testPlan
7. failingTests
8. redEvidence
9. implementation
10. qualityGate
11. validation
12. review
13. smokeGate
14. report
15. commit
16. done

## 4) Gate behavior requirements

1. `quality-gate` must implement delta fingerprint checks.
2. `validate` must verify sealed tests were not modified.
3. `review-adversarial` must be mandatory and blocking.
4. `smoke-gate` required for UI-tagged subtasks.
5. `commit-subtask` must run only after all prior gates pass.

## 5) Run status requirements

1. Autonomous mode should never pause for human approvals.
2. Checkpoint nodes still emit approval artifacts for traceability.
3. Terminal statuses should be `completed`, `failed`, or `blocked` with explicit reason.

## 6) Evidence requirements per subtask

1. Architecture plan output.
2. Test plan output.
3. Red-test evidence.
4. Quality gate command transcripts.
5. Validation result.
6. Standard + adversarial review output.
7. Smoke evidence when required.
8. Final report.
9. Commit output with hash and file list.
