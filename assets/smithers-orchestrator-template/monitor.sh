#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DEFAULT_ORCH_DIR="${SCRIPT_DIR#$ROOT_DIR/}"
ORCH_DIR="${SMITHERS_ORCH_DIR:-$DEFAULT_ORCH_DIR}"
WORKFLOW_PATH="${SMITHERS_WORKFLOW_PATH:-${ORCH_DIR}/workflow.tsx}"

usage() {
  cat <<'EOF'
Usage:
  bash scripts/<orchestrator-dir>/monitor.sh <command> [run-id] [arg]

Commands:
  latest-run-id              Print latest run id
  list                       List recent runs
  status [run-id]            Show status for run id (defaults to latest)
  frames [run-id] [tail]     Show parsed recent events from stream log (defaults to latest run, tail=200)
  log [run-id] [tail]        Show run stream.ndjson tail (defaults to latest run, tail=200)
  follow-log [run-id]        Follow stream.ndjson for run id (defaults to latest)
  follow [run-id] [interval] Poll status + recent frames until terminal status

Environment:
  RUN_ID      Optional run id fallback
  TAIL        Default tail line count for frames/log (default 200)
  INTERVAL    Poll interval seconds for follow mode (default 5)
EOF
}

latest_run_id() {
  local executions_dir="$ROOT_DIR/.smithers/executions"
  if [[ ! -d "$executions_dir" ]]; then
    echo "No executions directory found at $executions_dir" >&2
    exit 1
  fi
  local latest
  latest="$(ls -1t "$executions_dir" 2>/dev/null | head -n 1)"
  if [[ -z "$latest" ]]; then
    echo "No smithers runs found in $executions_dir" >&2
    exit 1
  fi
  printf "%s\n" "$latest"
}

resolve_run_id() {
  local arg_run_id="${1:-}"
  if [[ -n "$arg_run_id" ]]; then
    printf "%s\n" "$arg_run_id"
    return 0
  fi
  if [[ -n "${RUN_ID:-}" ]]; then
    printf "%s\n" "$RUN_ID"
    return 0
  fi
  latest_run_id
}

terminal_status() {
  local status="${1:-}"
  case "$status" in
    completed|failed|cancelled|error)
      return 0
      ;;
    *)
      return 1
      ;;
  esac
}

status_of() {
  local run_id="$1"
  if bunx smithers status "$WORKFLOW_PATH" --run-id "$run_id"; then
    return 0
  fi
  printf '{"runId":"%s","status":"unknown","error":"smithers status unavailable (possible db lock)"}\n' "$run_id"
}

stream_file_for() {
  local run_id="$1"
  printf "%s/.smithers/executions/%s/logs/stream.ndjson\n" "$ROOT_DIR" "$run_id"
}

print_events_tail() {
  local file_path="$1"
  local lines="$2"
  tail -n "$lines" "$file_path" | bun -e '
    const text = await Bun.stdin.text();
    const rows = text.split(/\r?\n/).filter(Boolean);
    for (const row of rows) {
      try {
        const event = JSON.parse(row);
        const ts = typeof event.timestampMs === "number"
          ? new Date(event.timestampMs).toISOString()
          : "-";
        const parts = [ts, String(event.type ?? "UnknownEvent")];
        if (event.nodeId) parts.push(`node=${event.nodeId}`);
        if (event.iteration !== undefined) parts.push(`iter=${event.iteration}`);
        if (event.attempt !== undefined) parts.push(`attempt=${event.attempt}`);
        if (event.frameNo !== undefined) parts.push(`frame=${event.frameNo}`);
        if (event.reason) parts.push(`reason=${String(event.reason).slice(0, 120)}`);
        console.log(parts.join(" | "));
      } catch {
        console.log(row);
      }
    }
  '
}

COMMAND="${1:-status}"
case "$COMMAND" in
  latest-run-id)
    latest_run_id
    ;;
  list)
    LIMIT_ROWS="${LIMIT:-20}"
    ls -1t "$ROOT_DIR/.smithers/executions" 2>/dev/null | head -n "$LIMIT_ROWS"
    ;;
  status)
    RUN="$(resolve_run_id "${2:-}")"
    status_of "$RUN"
    ;;
  frames)
    RUN="$(resolve_run_id "${2:-}")"
    LINES="${3:-${TAIL:-200}}"
    FILE="$(stream_file_for "$RUN")"
    if [[ ! -f "$FILE" ]]; then
      echo "No log file found for run $RUN at $FILE"
      exit 1
    fi
    print_events_tail "$FILE" "$LINES"
    ;;
  log)
    RUN="$(resolve_run_id "${2:-}")"
    LINES="${3:-${TAIL:-200}}"
    FILE="$(stream_file_for "$RUN")"
    if [[ ! -f "$FILE" ]]; then
      echo "No log file found for run $RUN at $FILE"
      exit 1
    fi
    tail -n "$LINES" "$FILE"
    ;;
  follow-log)
    RUN="$(resolve_run_id "${2:-}")"
    FILE="$(stream_file_for "$RUN")"
    if [[ ! -f "$FILE" ]]; then
      echo "No log file found for run $RUN at $FILE"
      exit 1
    fi
    tail -f "$FILE"
    ;;
  follow)
    RUN="$(resolve_run_id "${2:-}")"
    WAIT_SECONDS="${3:-${INTERVAL:-5}}"
    LINES="${TAIL:-120}"
    FILE="$(stream_file_for "$RUN")"
    if [[ ! -f "$FILE" ]]; then
      echo "No log file found for run $RUN at $FILE"
      exit 1
    fi
    LAST_LINE=0
    INITIAL_TOTAL="$(wc -l < "$FILE" | tr -d ' ')"
    if [[ "$INITIAL_TOTAL" =~ ^[0-9]+$ ]] && (( INITIAL_TOTAL > LINES )); then
      LAST_LINE=$((INITIAL_TOTAL - LINES))
    fi
    while true; do
      printf "\n===== %s =====\n" "$(date)"
      STATUS_JSON="$(status_of "$RUN")"
      echo "$STATUS_JSON"
      CURRENT_TOTAL="$(wc -l < "$FILE" | tr -d ' ')"
      if [[ ! "$CURRENT_TOTAL" =~ ^[0-9]+$ ]]; then
        CURRENT_TOTAL="$LAST_LINE"
      fi
      NEW_LINES=$((CURRENT_TOTAL - LAST_LINE))
      if (( NEW_LINES > 0 )); then
        echo "----- new frames (${NEW_LINES}) -----"
        print_events_tail "$FILE" "$NEW_LINES"
        LAST_LINE="$CURRENT_TOTAL"
      else
        echo "----- new frames (0) -----"
      fi
      STATUS="$(printf "%s" "$STATUS_JSON" | bun -e '
        const text = await Bun.stdin.text();
        const row = JSON.parse(text);
        console.log(row?.status ?? "");
      ')"
      if terminal_status "$STATUS"; then
        echo "Run $RUN reached terminal status: $STATUS"
        break
      fi
      sleep "$WAIT_SECONDS"
    done
    ;;
  -h|--help|help)
    usage
    ;;
  *)
    echo "Unknown command: $COMMAND"
    usage
    exit 1
    ;;
esac
