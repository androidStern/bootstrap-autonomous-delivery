// @ts-nocheck
import { relative } from "node:path";

export const MAX_IMPLEMENTATION_ROUNDS = 5;

export const SOURCE_OF_TRUTH_ORDER = [
  "PRD.md",
  "Stories.md",
  "Technical-Plan.md",
  "API-Surface.md",
  "ADR set",
  "Testing-Blueprint.md",
] as const;

const detectedOrchestratorDir = (() => {
  try {
    const rel = relative(process.cwd(), import.meta.dir).replace(/\\/g, "/");
    return rel && rel !== "." ? rel : "scripts/smithers-delivery";
  } catch {
    return "scripts/smithers-delivery";
  }
})();

export const ORCHESTRATOR_DIR =
  process.env.SMITHERS_ORCH_DIR ?? detectedOrchestratorDir;

export const PLANNING_DOC_ROOT =
  process.env.SMITHERS_PLANNING_DOC_ROOT ??
  ".planning/features/feature";

export const ROADMAP_MD_PATH =
  process.env.SMITHERS_ROADMAP_MD_PATH ??
  `${PLANNING_DOC_ROOT}/Implementation-Roadmap.md`;

export const ROADMAP_JSON_PATH =
  process.env.SMITHERS_ROADMAP_JSON_PATH ??
  `${PLANNING_DOC_ROOT}/Implementation-Roadmap.v1.json`;

export const WORKFLOW_NAME =
  process.env.SMITHERS_WORKFLOW_NAME ??
  "autonomous-delivery-orchestrator";

export const APP_BASE_URL =
  process.env.SMITHERS_APP_URL ?? "http://localhost:3000";
