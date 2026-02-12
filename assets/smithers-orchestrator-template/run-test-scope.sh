#!/usr/bin/env bash
set -euo pipefail

SCOPE="${1:-all}"

case "$SCOPE" in
  unit)
    if [ ! -d "tests/unit" ] || [ -z "$(find tests/unit -type f 2>/dev/null)" ]; then
      echo "[test:unit] no tests/unit files yet; passing."
      exit 0
    fi
    bun test tests/unit
    ;;
  integration)
    if [ ! -d "tests/integration" ] || [ -z "$(find tests/integration -type f 2>/dev/null)" ]; then
      echo "[test:integration] no tests/integration files yet; passing."
      exit 0
    fi
    bun test tests/integration
    ;;
  e2e)
    if [ ! -d "tests/e2e" ] || [ -z "$(find tests/e2e -type f 2>/dev/null)" ]; then
      echo "[test:e2e] no tests/e2e files yet; passing."
      exit 0
    fi
    bun test tests/e2e
    ;;
  all)
    bun run test:unit
    bun run test:integration
    bun run test:e2e
    ;;
  *)
    echo "Unknown scope: $SCOPE"
    exit 1
    ;;
esac
