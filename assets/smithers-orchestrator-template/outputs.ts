// @ts-nocheck
import { z } from "zod";

const FingerprintSetSchema = z.object({
  typecheck: z.array(z.string()),
  lint: z.array(z.string()),
  test: z.array(z.string()),
});

const GateCommandResultSchema = z.object({
  name: z.enum([
    "typecheck",
    "lint",
    "test",
    "test:subtask",
    "agent-browser-smoke",
    "git-commit",
  ]),
  command: z.string(),
  executed: z.boolean(),
  exitCode: z.number().nullable(),
  status: z.enum(["PASS", "FAIL", "SKIPPED"]),
  outputSummary: z.string(),
});

const ReviewIssueSchema = z.object({
  severity: z.enum(["critical", "major", "minor", "nit"]),
  file: z.string(),
  line: z.number().nullable(),
  description: z.string(),
  suggestion: z.string().nullable(),
});

export const DiscoverOutput = z.object({
  cycle: z.number().int().nonnegative(),
  readySubtaskIds: z.array(z.string()),
  selectedSubtaskId: z.string().nullable(),
  rationale: z.string(),
  blockedSummary: z.string().nullable(),
});

export const BaselineOutput = z.object({
  capturedAt: z.string(),
  scriptsAvailable: z.object({
    typecheck: z.boolean(),
    lint: z.boolean(),
    test: z.boolean(),
  }),
  commandsRun: z.array(GateCommandResultSchema),
  fingerprints: FingerprintSetSchema,
  parserReliable: z.boolean(),
  failClosedReason: z.string().nullable(),
  notes: z.array(z.string()),
});

export const ResearchOutput = z.object({
  subtaskId: z.string(),
  summary: z.string(),
  constraints: z.array(z.string()),
  referencesUsed: z.array(z.string()),
  risks: z.array(z.string()),
});

export const ArchitecturePlanOutput = z.object({
  subtaskId: z.string(),
  architecturePlan: z.string(),
  moduleBoundaries: z.array(z.string()),
  implementationOrder: z.array(z.string()),
  risks: z.array(z.string()),
});

// Approval rows are autonomous checkpoint artifacts (not human decisions).
export const ApprovalOutput = z.object({
  subtaskId: z.string(),
  gate: z.enum(["ARCHITECTURE", "TEST_PLAN", "TEST_SEAL"]),
  status: z.literal("approved"),
  artifactNodeId: z.string(),
  note: z.string().nullable(),
});

export const TestPlanOutput = z.object({
  subtaskId: z.string(),
  suites: z.array(z.string()),
  scenarios: z.array(z.string()),
  commands: z.array(z.string()),
  rationale: z.string(),
});

export const FailingTestsOutput = z.object({
  subtaskId: z.string(),
  filesCreated: z.array(z.string()),
  filesModified: z.array(z.string()),
  sealedTestFiles: z.array(z.string()),
  summary: z.string(),
});

export const RedEvidenceOutput = z.object({
  subtaskId: z.string(),
  redConfirmed: z.boolean(),
  commandOutputSummary: z.string(),
  observedFailures: z.array(z.string()),
  expectedFailureReasons: z.array(z.string()),
  sealedTestFiles: z.array(z.string()),
});

export const ImplementationOutput = z.object({
  subtaskId: z.string(),
  whatWasDone: z.string(),
  filesCreated: z.array(z.string()),
  filesModified: z.array(z.string()),
  testsTouched: z.array(z.string()),
  commandsRun: z.array(z.string()),
  unresolvedRisks: z.array(z.string()),
});

export const QualityGateOutput = z.object({
  subtaskId: z.string(),
  pass: z.boolean(),
  failClosed: z.boolean(),
  parserReliable: z.boolean(),
  commandsRun: z.array(GateCommandResultSchema),
  currentFingerprints: FingerprintSetSchema,
  newFingerprints: FingerprintSetSchema,
  baselineOnlyFailures: z.array(z.string()),
  blockingReasons: z.array(z.string()),
  summary: z.string(),
});

export const ValidationOutput = z.object({
  subtaskId: z.string(),
  allPassed: z.boolean(),
  failingSummary: z.string().nullable(),
  fullOutput: z.string(),
  checksRun: z.array(z.string()),
  sealedTestsIntact: z.boolean(),
});

export const SmokeGateOutput = z.object({
  subtaskId: z.string(),
  required: z.boolean(),
  pass: z.boolean(),
  skipped: z.boolean(),
  commandsRun: z.array(GateCommandResultSchema),
  urlChecks: z.array(z.string()),
  snapshotRefs: z.array(z.string()),
  evidencePaths: z.array(z.string()),
  blockingReasons: z.array(z.string()),
  summary: z.string(),
});

export const ReviewOutput = z.object({
  subtaskId: z.string(),
  reviewerKind: z.enum(["standard", "adversarial"]),
  approved: z.boolean(),
  issues: z.array(ReviewIssueSchema),
  feedback: z.string(),
});

export const ReportOutput = z.object({
  subtaskId: z.string(),
  status: z.enum(["completed", "blocked", "failed"]),
  summary: z.string(),
  acceptanceCriteriaChecklist: z.array(z.string()),
  testEvidence: z.array(z.string()),
  followUps: z.array(z.string()),
});

export const CommitOutput = z.object({
  subtaskId: z.string(),
  attempted: z.boolean(),
  committed: z.boolean(),
  commitMessage: z.string(),
  commitHash: z.string().nullable(),
  filesStaged: z.array(z.string()),
  filesCommitted: z.array(z.string()),
  commandsRun: z.array(GateCommandResultSchema),
  blockingReasons: z.array(z.string()),
  summary: z.string(),
});

export const WorkflowDoneOutput = z.object({
  status: z.enum(["completed", "blocked"]),
  completedSubtaskCount: z.number().int().nonnegative(),
  remainingSubtaskCount: z.number().int().nonnegative(),
  summary: z.string(),
});

export type DiscoverOutput = z.infer<typeof DiscoverOutput>;
export type BaselineOutput = z.infer<typeof BaselineOutput>;
export type ResearchOutput = z.infer<typeof ResearchOutput>;
export type ArchitecturePlanOutput = z.infer<typeof ArchitecturePlanOutput>;
export type ApprovalOutput = z.infer<typeof ApprovalOutput>;
export type TestPlanOutput = z.infer<typeof TestPlanOutput>;
export type FailingTestsOutput = z.infer<typeof FailingTestsOutput>;
export type RedEvidenceOutput = z.infer<typeof RedEvidenceOutput>;
export type ImplementationOutput = z.infer<typeof ImplementationOutput>;
export type QualityGateOutput = z.infer<typeof QualityGateOutput>;
export type ValidationOutput = z.infer<typeof ValidationOutput>;
export type SmokeGateOutput = z.infer<typeof SmokeGateOutput>;
export type ReviewOutput = z.infer<typeof ReviewOutput>;
export type ReportOutput = z.infer<typeof ReportOutput>;
export type CommitOutput = z.infer<typeof CommitOutput>;
export type WorkflowDoneOutput = z.infer<typeof WorkflowDoneOutput>;
