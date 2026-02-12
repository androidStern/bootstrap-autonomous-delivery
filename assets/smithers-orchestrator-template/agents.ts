// @ts-nocheck
import { ClaudeCodeAgent, CodexAgent } from "smithers-orchestrator";
import { ADVERSARIAL_REVIEW_PROMPT, BASE_SYSTEM_PROMPT } from "./system-prompts";

const UNSAFE = process.env.SMITHERS_UNSAFE === "1";
const CODEX_FULL_AUTO = process.env.CODEX_FULL_AUTO === "1";
const RAW_CODEX_SANDBOX = process.env.CODEX_SANDBOX;
const CODEX_SANDBOX =
  RAW_CODEX_SANDBOX === "read-only" ||
  RAW_CODEX_SANDBOX === "workspace-write" ||
  RAW_CODEX_SANDBOX === "danger-full-access"
    ? RAW_CODEX_SANDBOX
    : "workspace-write";
const CODEX_PROFILE = process.env.CODEX_PROFILE;

const REPO_ROOT = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");

const CODEX_MODEL = process.env.CODEX_MODEL ?? "gpt-5.3-codex";
const CLAUDE_MODEL = "claude-opus-4-1";
const CODEX_REASONING_EFFORT = "xhigh";

export const plannerAgent = new CodexAgent({
  model: CODEX_MODEL,
  systemPrompt: BASE_SYSTEM_PROMPT,
  cwd: REPO_ROOT,
  yolo: UNSAFE,
  sandbox: CODEX_SANDBOX,
  profile: CODEX_PROFILE,
  fullAuto: CODEX_FULL_AUTO,
  config: { model_reasoning_effort: CODEX_REASONING_EFFORT },
  timeoutMs: 45 * 60 * 1000,
});

export const implementerAgent = new CodexAgent({
  model: CODEX_MODEL,
  systemPrompt: BASE_SYSTEM_PROMPT,
  cwd: REPO_ROOT,
  yolo: UNSAFE,
  sandbox: CODEX_SANDBOX,
  profile: CODEX_PROFILE,
  fullAuto: CODEX_FULL_AUTO,
  config: { model_reasoning_effort: CODEX_REASONING_EFFORT },
  timeoutMs: 45 * 60 * 1000,
});

export const reviewerAgent = new ClaudeCodeAgent({
  model: CLAUDE_MODEL,
  systemPrompt: BASE_SYSTEM_PROMPT,
  dangerouslySkipPermissions: UNSAFE,
  timeoutMs: 45 * 60 * 1000,
});

export const adversarialReviewerAgent = new ClaudeCodeAgent({
  model: CLAUDE_MODEL,
  systemPrompt: `${BASE_SYSTEM_PROMPT}\n\n${ADVERSARIAL_REVIEW_PROMPT}`,
  dangerouslySkipPermissions: UNSAFE,
  timeoutMs: 45 * 60 * 1000,
});
