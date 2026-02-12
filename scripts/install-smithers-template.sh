#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <target-repo-root> [orchestrator-dir]"
  echo "Example: $0 /path/to/repo scripts/smithers-delivery"
  exit 1
fi

TARGET_ROOT="$1"
ORCH_DIR="${2:-scripts/smithers-delivery}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATE_DIR="$(cd "$SCRIPT_DIR/../assets/smithers-orchestrator-template" && pwd)"
TARGET_DIR="$TARGET_ROOT/$ORCH_DIR"

mkdir -p "$TARGET_DIR"

rsync -a \
  --exclude 'workflow.db*' \
  "$TEMPLATE_DIR/" "$TARGET_DIR/"

chmod +x "$TARGET_DIR/monitor.sh" "$TARGET_DIR/run.sh" "$TARGET_DIR/run-test-scope.sh" "$TARGET_DIR/agent-browser-smoke.sh"

cat <<MSG
Installed Smithers template to:
  $TARGET_DIR

Next steps in target repo:
1) Optional env defaults (auto-detected if omitted):
   export SMITHERS_ORCH_DIR="$ORCH_DIR"
   export SMITHERS_WORKFLOW_PATH="$ORCH_DIR/workflow.tsx"
2) Add package scripts for smithers run/monitor/viz commands.
3) Configure planning root:
   export SMITHERS_PLANNING_DOC_ROOT=".planning/features/<feature-slug>"
4) Generate roadmap JSON and run:
   bun run smithers:roadmap:build
   bun run smithers:run:fullauto
MSG
