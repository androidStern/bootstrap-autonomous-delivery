# Smithers Reference Implementation (Shipped in Skill)

This skill ships a full reference implementation under:
`assets/smithers-orchestrator-template/`

## What is shipped

1. Complete workflow graph (`workflow.tsx`).
2. Dependency selection step (`components/DiscoverNextSubtask.tsx`).
3. Subtask pipeline (`components/SubtaskPipeline.tsx`).
4. Ralph loop + hard gates (`components/ImplementationLoop.tsx`).
5. Typed outputs (`outputs.ts`) and table registry (`smithers.ts`).
6. Agent wiring (`agents.ts`) and prompt contracts (`system-prompts.ts`).
7. Roadmap parser/compiler (`build-roadmap-json.ts`) and loader (`roadmap.ts`).
8. Runtime scripts (`run.sh`, `monitor.sh`, `run-test-scope.sh`, `agent-browser-smoke.sh`).
9. Full AgentPrism visualizer (`visualizer/*`, including vendored UI components).

## Decoupling model

The template uses environment-driven settings so it can run in any repository.

Key env vars:
1. `SMITHERS_ORCH_DIR`
2. `SMITHERS_WORKFLOW_PATH`
3. `SMITHERS_WORKFLOW_NAME`
4. `SMITHERS_PLANNING_DOC_ROOT`
5. `SMITHERS_ROADMAP_MD_PATH`
6. `SMITHERS_ROADMAP_JSON_PATH`
7. `SMITHERS_UI_SMOKE_SUBTASKS`
8. `SMITHERS_APP_URL`
9. `SMITHERS_VIZ_PORT`

## Installation in a target repo

1. Run the installer script:
```bash
bash <skill-dir>/scripts/install-smithers-template.sh <target-repo-root> scripts/smithers-delivery
```
2. Add package scripts from `references/package-scripts.template.json`.
3. Configure planning-root env vars for the target feature.
4. Build roadmap JSON and run Smithers.

## Why ship the full implementation

1. Avoid re-implementing orchestration scaffolding per repository.
2. Preserve proven gate sequence and output schemas.
3. Keep visualizer and monitor tooling consistent across projects.
4. Reduce setup variance and operator confusion.
