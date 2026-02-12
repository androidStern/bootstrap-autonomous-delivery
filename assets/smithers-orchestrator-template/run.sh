#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DEFAULT_ORCH_DIR="${SCRIPT_DIR#$ROOT_DIR/}"
ORCH_DIR="${SMITHERS_ORCH_DIR:-$DEFAULT_ORCH_DIR}"
WORKFLOW_PATH="${SMITHERS_WORKFLOW_PATH:-${ORCH_DIR}/workflow.tsx}"

export USE_CLI_AGENTS="${USE_CLI_AGENTS:-1}"
export SMITHERS_DEBUG="${SMITHERS_DEBUG:-1}"

cd "$ROOT_DIR"

bun run smithers:roadmap:build
bunx smithers run "$WORKFLOW_PATH" --input '{}' --root "$ROOT_DIR" --allow-network
