#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <feature-dir>"
  echo "Example: $0 .planning/features/my-feature"
  exit 1
fi

FEATURE_DIR="$1"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATE_DIR="$(cd "$SCRIPT_DIR/../references/templates" && pwd)"
ADR_DIR="$FEATURE_DIR/adr"

mkdir -p "$FEATURE_DIR"
mkdir -p "$ADR_DIR"

copy_if_missing() {
  local src="$1"
  local dst="$2"
  if [[ -f "$dst" ]]; then
    echo "skip (exists): $dst"
  else
    cp "$src" "$dst"
    echo "created: $dst"
  fi
}

copy_if_missing "$TEMPLATE_DIR/PRD.template.md" "$FEATURE_DIR/PRD.md"
copy_if_missing "$TEMPLATE_DIR/Stories.template.md" "$FEATURE_DIR/Stories.md"
copy_if_missing "$TEMPLATE_DIR/Technical-Plan.template.md" "$FEATURE_DIR/Technical-Plan.md"
copy_if_missing "$TEMPLATE_DIR/API-Surface.template.md" "$FEATURE_DIR/API-Surface.md"
copy_if_missing "$TEMPLATE_DIR/Testing-Blueprint.template.md" "$FEATURE_DIR/Testing-Blueprint.md"
copy_if_missing "$TEMPLATE_DIR/Implementation-Roadmap.template.md" "$FEATURE_DIR/Implementation-Roadmap.md"
copy_if_missing "$TEMPLATE_DIR/adr/README.template.md" "$ADR_DIR/README.md"
copy_if_missing "$TEMPLATE_DIR/adr/TRACEABILITY.template.md" "$ADR_DIR/TRACEABILITY.md"
copy_if_missing "$TEMPLATE_DIR/adr/OPEN-QUESTIONS.template.md" "$ADR_DIR/OPEN-QUESTIONS.md"

ADR_TEMPLATE="$TEMPLATE_DIR/adr/ADR.template.md"

ADR_TITLES=(
  "stack-and-runtime"
  "domain-boundaries"
  "auth-and-identity"
  "access-control-model"
  "api-contract-model"
  "data-model-and-indexing"
  "state-machine-and-jobs"
  "privacy-reveal-shaping"
  "events-notifications"
  "discovery-ranking"
  "channel-adapter-strategy"
  "observability-and-reliability"
)

for i in "${!ADR_TITLES[@]}"; do
  n=$((i + 1))
  id=$(printf "%03d" "$n")
  slug="${ADR_TITLES[$i]}"
  title=$(echo "$slug" | tr '-' ' ')
  out="$ADR_DIR/ADR-${id}-${slug}.md"

  if [[ -f "$out" ]]; then
    echo "skip (exists): $out"
    continue
  fi

  sed \
    -e "s/ADR-XXX/ADR-${id}/g" \
    -e "s/<Title>/${title}/g" \
    "$ADR_TEMPLATE" > "$out"

  echo "created: $out"
done

echo "Scaffold complete for $FEATURE_DIR"
