# Smithers Orchestrator Template (Portable)

This is a reusable autonomous orchestration package intended to be copied into any repository.

## What is included

1. Workflow engine entrypoint and dependency-aware subtask loop.
2. Subtask pipeline with test-first checkpoints.
3. Ralph implementation loop with hard gates.
4. Typed output schemas and Smithers table registry.
5. Agent wiring (planner/implementer/standard reviewer/adversarial reviewer).
6. Roadmap compiler from markdown to JSON.
7. Monitoring CLI wrappers for status/frames/log follow.
8. AgentPrism visualizer sidecar for run visibility.

## Directory map

1. `workflow.tsx`
2. `components/`
3. `agents.ts`
4. `system-prompts.ts`
5. `outputs.ts`
6. `roadmap-schema.ts`
7. `roadmap.ts`
8. `build-roadmap-json.ts`
9. `smithers.ts`
10. `monitor.sh`
11. `run.sh`
12. `visualizer/`

## Environment knobs (decoupling)

1. `SMITHERS_ORCH_DIR`
Default: auto-detected from installed script location.
2. `SMITHERS_WORKFLOW_PATH`
Default: `${SMITHERS_ORCH_DIR}/workflow.tsx`
3. `SMITHERS_WORKFLOW_NAME`
Default: `autonomous-delivery-orchestrator`
4. `SMITHERS_PLANNING_DOC_ROOT`
Default: `.planning/features/feature`
5. `SMITHERS_ROADMAP_MD_PATH`
Default: `${SMITHERS_PLANNING_DOC_ROOT}/Implementation-Roadmap.md`
6. `SMITHERS_ROADMAP_JSON_PATH`
Default: `${SMITHERS_PLANNING_DOC_ROOT}/Implementation-Roadmap.v1.json`
7. `SMITHERS_UI_SMOKE_SUBTASKS`
Default: empty CSV list
8. `SMITHERS_APP_URL`
Default: `http://localhost:3000`
9. `SMITHERS_VIZ_PORT`
Default: `3313`
10. `SMITHERS_ROOT_DIR`
Default: current working directory when launching visualizer.

## Required package scripts in target repo

Add these script entries (names may vary):

1. `smithers:roadmap:build`
2. `smithers:run`
3. `smithers:resume`
4. `smithers:run:fullauto`
5. `smithers:resume:fullauto`
6. `smithers:list`
7. `smithers:status`
8. `smithers:frames`
9. `smithers:log`
10. `smithers:follow`
11. `smithers:follow-log`
12. `smithers:viz`

## Execution contract

1. Baseline capture at run start (`typecheck`/`lint`/`test` fingerprints).
2. Dependency-ready subtask discovery each cycle.
3. Per-subtask pipeline:
- research
- architecture checkpoint
- test-plan checkpoint
- write failing tests
- run red tests
- test-seal checkpoint
4. Ralph loop:
- implement
- quality gate (delta)
- validation
- standard review
- adversarial review
- smoke gate (when required)
5. Report + local per-subtask commit.

## Notes

1. This template never auto-pushes commits.
2. In autonomous mode, checkpoints are auto-recorded, not human-paused.
3. Keep `OPEN-QUESTIONS.md` empty before long autonomous runs.
