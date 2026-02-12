#!/usr/bin/env bash
set -euo pipefail

URL="${AGENT_BROWSER_SMOKE_URL:-${SMITHERS_APP_URL:-http://localhost:3000}}"
SUBTASK=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --subtask)
      SUBTASK="${2:-}"
      shift 2
      ;;
    --url)
      URL="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1"
      exit 1
      ;;
  esac
done

if ! command -v agent-browser >/dev/null 2>&1; then
  echo "agent-browser CLI is required but not installed"
  exit 1
fi

echo "[smoke] subtask=${SUBTASK:-unknown} url=$URL"
if ! agent-browser open "$URL" >/tmp/agent-browser-smoke-open.log 2>&1; then
  echo "Failed to open $URL with agent-browser"
  cat /tmp/agent-browser-smoke-open.log 2>/dev/null || true
  exit 1
fi

TITLE_OUTPUT="$(agent-browser get title 2>/tmp/agent-browser-smoke-title.err || true)"
SNAPSHOT_OUTPUT="$(agent-browser snapshot -i 2>/tmp/agent-browser-smoke-snapshot.err || true)"

if [[ -z "$TITLE_OUTPUT" ]]; then
  echo "Failed to capture page title"
  cat /tmp/agent-browser-smoke-title.err 2>/dev/null || true
  exit 1
fi

if [[ -z "$SNAPSHOT_OUTPUT" ]]; then
  echo "Failed to capture snapshot"
  cat /tmp/agent-browser-smoke-snapshot.err 2>/dev/null || true
  exit 1
fi

echo "TITLE: $TITLE_OUTPUT"
echo "SNAPSHOT: $SNAPSHOT_OUTPUT"

agent-browser close >/tmp/agent-browser-smoke-close.log 2>&1 || true
