# Smithers AgentPrism Sidecar (Portable)

Read-only visualizer for Smithers execution logs.

## Start

```bash
bun run smithers:viz
```

Default URL: `http://localhost:3313`

Custom port:

```bash
SMITHERS_VIZ_PORT=4313 bun run smithers:viz
```

## Data source

1. Reads `.smithers/executions/<run-id>/logs/stream.ndjson`.
2. Adapts Smithers node events into AgentPrism spans.

## API

1. `GET /api/health`
2. `GET /api/runs`
3. `GET /api/runs/:runId`

## Safety

1. Read-only sidecar.
2. Does not execute `run/resume/cancel` commands.
3. Safe to run while an orchestration run is active.
