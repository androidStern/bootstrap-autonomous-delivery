// @ts-nocheck
import { Ralph, Sequence } from "smithers-orchestrator";
import { APP_BASE_URL, MAX_IMPLEMENTATION_ROUNDS } from "../config";
import {
  adversarialReviewerAgent,
  implementerAgent,
  reviewerAgent,
} from "../agents";
import {
  type BaselineOutput,
  type QualityGateOutput,
  type ReviewOutput,
  type SmokeGateOutput,
  type TestPlanOutput,
  type ValidationOutput,
} from "../outputs";
import { Task, tables } from "../smithers";
import type { RoadmapSubtask } from "../roadmap-schema";

interface ImplementationLoopProps {
  subtask: RoadmapSubtask;
  sealedTestFiles: string[];
  baseline?: BaselineOutput;
  testPlan?: TestPlanOutput;
  latestQualityGate?: QualityGateOutput;
  latestValidation?: ValidationOutput;
  standardReview?: ReviewOutput;
  adversarialReview?: ReviewOutput;
  latestSmokeGate?: SmokeGateOutput;
  e03Completed: boolean;
}

function collectReviewIssues(
  standardReview: ReviewOutput | undefined,
  adversarialReview: ReviewOutput | undefined,
): string {
  const allIssues = [
    ...(standardReview?.issues ?? []),
    ...(adversarialReview?.issues ?? []),
  ];

  if (allIssues.length === 0) {
    return "No open issues from prior reviews.";
  }

  return JSON.stringify(allIssues, null, 2);
}

export function ImplementationLoop({
  subtask,
  sealedTestFiles,
  baseline,
  testPlan,
  latestQualityGate,
  latestValidation,
  standardReview,
  adversarialReview,
  latestSmokeGate,
  e03Completed,
}: ImplementationLoopProps) {
  const subtaskId = subtask.id;

  const qualityPassed = latestQualityGate?.pass === true;
  const validationPassed = latestValidation?.allPassed === true;
  const standardApproved = standardReview?.approved === true;
  const adversarialApproved = adversarialReview?.approved === true;

  const smokeRequired = subtask.executionHints.requiresAgentBrowserSmoke;
  const smokePassed = smokeRequired
    ? latestSmokeGate?.pass === true
    : true;

  const loopComplete =
    qualityPassed &&
    validationPassed &&
    standardApproved &&
    adversarialApproved &&
    smokePassed;

  return (
    <Ralph
      id={`${subtaskId}:implementation-loop`}
      until={loopComplete}
      maxIterations={MAX_IMPLEMENTATION_ROUNDS}
      onMaxReached="fail"
    >
      <Sequence>
        <Task
          id={`${subtaskId}:implement`}
          output={tables.implementation}
          agent={implementerAgent}
          timeoutMs={45 * 60 * 1000}
        >
          {`Implement subtask ${subtaskId}: ${subtask.title}

Acceptance criteria:
${subtask.acceptanceCriteria.map((item, index) => `${index + 1}. ${item}`).join("\n")}

Required tests:
${subtask.requiredTests.map((item, index) => `${index + 1}. ${item}`).join("\n")}

Approved test commands:
${JSON.stringify(testPlan?.commands ?? [], null, 2)}

Execution hints:
${JSON.stringify(subtask.executionHints, null, 2)}

Traceability:
Stories: ${subtask.traceability.stories.join(", ") || "none"}
FRs: ${subtask.traceability.frs.join(", ") || "none"}

Sealed tests (immutable):
${JSON.stringify(sealedTestFiles, null, 2)}
Do not modify these files after test-seal checkpoint.

Prior quality gate:
${latestQualityGate ? JSON.stringify(latestQualityGate, null, 2) : "No prior quality gate output."}

Prior validation status:
${latestValidation ? JSON.stringify(latestValidation, null, 2) : "No prior validation output."}

Prior review issues:
${collectReviewIssues(standardReview, adversarialReview)}

Implementation requirements:
1. Implement only what is required for this subtask.
2. Do not reward-hack tests or gate logic.
3. Keep ACL/privacy/lifecycle enforcement server-side.
4. Run relevant tests and include command evidence in output.
5. If previous reviews found issues, fix all of them in this iteration.

Return JSON only.`}
        </Task>

        <Task
          id={`${subtaskId}:quality-gate`}
          output={tables.qualityGate}
          agent={implementerAgent}
          retries={2}
          continueOnFail={true}
          timeoutMs={20 * 60 * 1000}
        >
          {`Run hard delta quality gate for subtask ${subtaskId}.

Baseline (from run start):
${baseline ? JSON.stringify(baseline, null, 2) : "No baseline output found. Fail closed with pass=false."}

Gate policy:
1. Always run: bun run typecheck.
2. Run subtask test commands from approved plan first:
   ${JSON.stringify(testPlan?.commands ?? [], null, 2)}
3. Run bun run lint and bun run test when scripts are available.
4. If E0.3 is completed (${e03Completed ? "true" : "false"}), missing lint/test scripts is blocking.
5. Normalize fingerprints as follows:
   - Typecheck: TSxxxx + normalized file path.
   - Lint: rule + normalized file path + line.
   - Test: test file + test name + failure signature.
6. Compare against baseline fingerprints; any NEW fingerprint is blocking.
7. If command fails but produces baseline-only fingerprints, mark pass=true with baseline note.
8. If parser confidence is low or output ambiguous, fail closed.

Output contract requirements (strict):
1. Return exactly one JSON object matching the quality gate schema fields only.
2. Do NOT include runId, nodeId, or iteration fields.
3. Do NOT include extra top-level keys.

Required top-level keys:
subtaskId, pass, failClosed, parserReliable, commandsRun, currentFingerprints, newFingerprints, baselineOnlyFailures, blockingReasons, summary

Return JSON only with machine-verifiable fields.`}
        </Task>

        <Task
          id={`${subtaskId}:validate`}
          output={tables.validation}
          agent={implementerAgent}
          timeoutMs={20 * 60 * 1000}
        >
          {`Validate subtask ${subtaskId} implementation independently.

Validation checklist:
1. Ensure latest quality gate passed:
${latestQualityGate ? JSON.stringify(latestQualityGate, null, 2) : "No quality gate output found."}
2. Verify sealed tests were not modified:
   - sealed test files: ${JSON.stringify(sealedTestFiles, null, 2)}
3. Ensure acceptance criteria are actually satisfied.
4. Ensure no mock-only / reward-hacked behavior.

If any check fails, allPassed must be false and failingSummary explicit.
Return JSON only.`}
        </Task>

        <Task
          id={`${subtaskId}:review-standard`}
          output={tables.review}
          agent={reviewerAgent}
          skipIf={!qualityPassed || !validationPassed}
          timeoutMs={20 * 60 * 1000}
        >
          {`Perform a strict standard code review for subtask ${subtaskId}.

Review targets:
- correctness against acceptance criteria
- architecture and boundary integrity
- test quality and determinism
- maintainability and clarity

Latest quality gate output:
${latestQualityGate ? JSON.stringify(latestQualityGate, null, 2) : "none"}

Latest validation output:
${latestValidation ? JSON.stringify(latestValidation, null, 2) : "none"}

Return JSON only with reviewerKind="standard".`}
        </Task>

        <Task
          id={`${subtaskId}:review-adversarial`}
          output={tables.review}
          agent={adversarialReviewerAgent}
          skipIf={!qualityPassed || !validationPassed}
          timeoutMs={20 * 60 * 1000}
        >
          {`Perform an adversarial review for subtask ${subtaskId}.

Required stance:
- assume hidden failure modes exist
- attempt ACL/privacy contract bypasses
- attempt lifecycle/race/edge-case flaws
- fail if sealed tests were modified (${JSON.stringify(sealedTestFiles, null, 2)})
- reject reward-hacking and fake gate outputs

Latest quality gate output:
${latestQualityGate ? JSON.stringify(latestQualityGate, null, 2) : "none"}

Review must be blocking by default unless implementation is genuinely robust.
Return JSON only with reviewerKind="adversarial".`}
        </Task>

        <Task
          id={`${subtaskId}:smoke-gate`}
          output={tables.smokeGate}
          agent={implementerAgent}
          skipIf={!qualityPassed || !validationPassed || !standardApproved || !adversarialApproved}
          timeoutMs={20 * 60 * 1000}
        >
          {`Run smoke gate for subtask ${subtaskId}.

Execution hints:
${JSON.stringify(subtask.executionHints, null, 2)}

Smoke policy:
1. If requiresAgentBrowserSmoke=false, set skipped=true, pass=true, and include explicit reason.
2. If requiresAgentBrowserSmoke=true:
   - Start local stack if needed (convex local-only + dev).
   - Verify ${APP_BASE_URL} is reachable.
   - Run package smoke entrypoint: bun run smoke:agent-browser -- --subtask ${subtaskId}
   - Collect snapshot refs and command output evidence.
3. Missing agent-browser tool, startup failures, or unreachable localhost for required smoke is blocking.
4. If uncertain/ambiguous result, fail closed.

Return JSON only with machine-verifiable fields.`}
        </Task>
      </Sequence>
    </Ralph>
  );
}
