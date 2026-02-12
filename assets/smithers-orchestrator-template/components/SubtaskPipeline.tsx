// @ts-nocheck
import { Sequence } from "smithers-orchestrator";
import { implementerAgent, plannerAgent, reviewerAgent } from "../agents";
import {
  type ArchitecturePlanOutput,
  type CommitOutput,
  type FailingTestsOutput,
  type ImplementationOutput,
  type QualityGateOutput,
  type RedEvidenceOutput,
  type ReportOutput,
  type ReviewOutput,
  type SmokeGateOutput,
  type TestPlanOutput,
  type ValidationOutput,
} from "../outputs";
import { Task, tables } from "../smithers";
import type { RoadmapSubtask } from "../roadmap-schema";
import { ImplementationLoop } from "./ImplementationLoop";

interface SubtaskPipelineProps {
  subtask: RoadmapSubtask;
  e03Completed: boolean;
  baseline?: any;
  existingReport?: ReportOutput;
  architecturePlan?: ArchitecturePlanOutput;
  testPlan?: TestPlanOutput;
  failingTests?: FailingTestsOutput;
  redEvidence?: RedEvidenceOutput;
  latestImplementation?: ImplementationOutput;
  latestQualityGate?: QualityGateOutput;
  latestValidation?: ValidationOutput;
  standardReview?: ReviewOutput;
  adversarialReview?: ReviewOutput;
  latestSmokeGate?: SmokeGateOutput;
  latestCommit?: CommitOutput;
}

function formatReferences(subtask: RoadmapSubtask): string {
  return subtask.references
    .map((reference) => `- ${reference.label}: ${reference.path}`)
    .join("\n");
}

export function SubtaskPipeline({
  subtask,
  e03Completed,
  baseline,
  existingReport,
  architecturePlan,
  testPlan,
  failingTests,
  redEvidence,
  latestImplementation,
  latestQualityGate,
  latestValidation,
  standardReview,
  adversarialReview,
  latestSmokeGate,
  latestCommit,
}: SubtaskPipelineProps) {
  const subtaskId = subtask.id;

  const sealedTestFiles =
    redEvidence?.sealedTestFiles ?? failingTests?.sealedTestFiles ?? [];

  const smokeRequired = subtask.executionHints.requiresAgentBrowserSmoke;
  const smokePassed = smokeRequired ? latestSmokeGate?.pass === true : true;

  const subtaskCompleted =
    latestQualityGate?.pass === true &&
    latestValidation?.allPassed === true &&
    standardReview?.approved === true &&
    adversarialReview?.approved === true &&
    smokePassed;

  const subtaskCommitted = latestCommit?.committed === true;
  const subtaskFullyDone =
    existingReport?.status === "completed" && subtaskCommitted;

  return (
    <Sequence key={subtaskId} skipIf={subtaskFullyDone}>
      <Task
        id={`${subtaskId}:research`}
        output={tables.research}
        agent={plannerAgent}
      >
        {`Research and summarize context for subtask ${subtaskId}: ${subtask.title}

References:
${formatReferences(subtask)}

Execution hints:
${JSON.stringify(subtask.executionHints, null, 2)}

Acceptance criteria:
${subtask.acceptanceCriteria.map((item, index) => `${index + 1}. ${item}`).join("\n")}

Required tests:
${subtask.requiredTests.map((item, index) => `${index + 1}. ${item}`).join("\n")}

Failure modes to avoid:
${subtask.failureModes.map((item, index) => `${index + 1}. ${item}`).join("\n") || "None documented."}

Return JSON only.`}
      </Task>

      <Task
        id={`${subtaskId}:plan-architecture`}
        output={tables.architecturePlan}
        agent={plannerAgent}
      >
        {`Produce architecture implementation plan for subtask ${subtaskId}.

Constraints:
- Preserve source hierarchy and ADR decisions.
- Keep module boundaries clean.
- Include boundary and API implications.

References:
${formatReferences(subtask)}

Return JSON only.`}
      </Task>

      <Task
        id={`${subtaskId}:approve-architecture`}
        output={tables.approval}
      >
        {{
          subtaskId,
          gate: "ARCHITECTURE",
          status: "approved",
          artifactNodeId: `${subtaskId}:plan-architecture`,
          note: `Auto-approved architecture checkpoint before test design for ${subtaskId}.`,
        }}
      </Task>

      <Task id={`${subtaskId}:plan-tests`} output={tables.testPlan} agent={plannerAgent}>
        {`Design the test plan for subtask ${subtaskId}.

Architecture plan context:
${architecturePlan ? JSON.stringify(architecturePlan, null, 2) : "No architecture plan output found yet."}

Subtask required tests:
${subtask.requiredTests.map((item, index) => `${index + 1}. ${item}`).join("\n")}

Include deterministic failure expectations for red-phase checks.
Return JSON only.`}
      </Task>

      <Task
        id={`${subtaskId}:approve-test-plan`}
        output={tables.approval}
      >
        {{
          subtaskId,
          gate: "TEST_PLAN",
          status: "approved",
          artifactNodeId: `${subtaskId}:plan-tests`,
          note: `Auto-approved test-plan checkpoint before writing failing tests for ${subtaskId}.`,
        }}
      </Task>

      <Task
        id={`${subtaskId}:write-failing-tests`}
        output={tables.failingTests}
        agent={plannerAgent}
      >
        {`Write failing tests for subtask ${subtaskId} according to approved plan.

Approved test plan:
${testPlan ? JSON.stringify(testPlan, null, 2) : "No test plan output found yet."}

Rules:
- tests must fail for the correct behavior gap
- do not implement production behavior in this step
- include explicit sealedTestFiles list in output

Return JSON only.`}
      </Task>

      <Task
        id={`${subtaskId}:run-red-tests`}
        output={tables.redEvidence}
        agent={plannerAgent}
      >
        {`Run the newly written tests for subtask ${subtaskId} and prove RED state.

Failing tests output:
${failingTests ? JSON.stringify(failingTests, null, 2) : "No failing test output found yet."}

Requirements:
- run relevant test commands
- confirm failures are for expected reasons only
- include observedFailures and expectedFailureReasons
- include sealedTestFiles exactly

Return JSON only.`}
      </Task>

      <Task
        id={`${subtaskId}:seal-tests`}
        output={tables.approval}
      >
        {{
          subtaskId,
          gate: "TEST_SEAL",
          status: "approved",
          artifactNodeId: `${subtaskId}:run-red-tests`,
          note: `Auto-approved test-seal checkpoint for ${subtaskId}. Tests are immutable after this gate.`,
        }}
      </Task>

      <ImplementationLoop
        subtask={subtask}
        sealedTestFiles={sealedTestFiles}
        baseline={baseline}
        testPlan={testPlan}
        latestQualityGate={latestQualityGate}
        latestValidation={latestValidation}
        standardReview={standardReview}
        adversarialReview={adversarialReview}
        latestSmokeGate={latestSmokeGate}
        e03Completed={e03Completed}
      />

      <Task id={`${subtaskId}:report`} output={tables.report} agent={reviewerAgent}>
        {`Create final implementation report for subtask ${subtaskId}.

Subtask completed status:
${subtaskCompleted ? "completed" : "blocked"}

Quality gate output:
${latestQualityGate ? JSON.stringify(latestQualityGate, null, 2) : "none"}

Validation output:
${latestValidation ? JSON.stringify(latestValidation, null, 2) : "none"}

Standard review:
${standardReview ? JSON.stringify(standardReview, null, 2) : "none"}

Adversarial review:
${adversarialReview ? JSON.stringify(adversarialReview, null, 2) : "none"}

Smoke gate:
${latestSmokeGate ? JSON.stringify(latestSmokeGate, null, 2) : "none"}

Report rules:
- status must be completed only when quality+validation+both reviews+required smoke all pass
- include acceptanceCriteriaChecklist and testEvidence
- include followUps only if truly unresolved

Return JSON only.`}
      </Task>

      <Task
        id={`${subtaskId}:commit-subtask`}
        output={tables.commit}
        agent={implementerAgent}
        skipIf={!subtaskCompleted || existingReport?.status !== "completed"}
      >
        {`Create local commit for completed subtask ${subtaskId}: ${subtask.title}.

Commit policy:
- one local commit per completed subtask
- never push
- commit message format: feat(${subtaskId}): ${subtask.title}

Preconditions (must hold):
- quality gate pass=true
- validation allPassed=true
- both reviews approved
- smoke gate pass=true when required
- report status=completed

Current precondition context:
qualityGate=${latestQualityGate ? JSON.stringify(latestQualityGate, null, 2) : "none"}
validation=${latestValidation ? JSON.stringify(latestValidation, null, 2) : "none"}
standardReview=${standardReview ? JSON.stringify(standardReview, null, 2) : "none"}
adversarialReview=${adversarialReview ? JSON.stringify(adversarialReview, null, 2) : "none"}
smokeGate=${latestSmokeGate ? JSON.stringify(latestSmokeGate, null, 2) : "none"}
report=${existingReport ? JSON.stringify(existingReport, null, 2) : "none"}

Expected files:
${JSON.stringify(
  {
    filesCreated: latestImplementation?.filesCreated ?? [],
    filesModified: latestImplementation?.filesModified ?? [],
    testsTouched: latestImplementation?.testsTouched ?? [],
  },
  null,
  2,
)}

Sealed tests (must be unchanged after seal):
${JSON.stringify(sealedTestFiles, null, 2)}

Commit behavior requirements:
1. Stage only declared implementation files plus approved generated files.
2. Fail if unexpected modified files are present.
3. Fail if sealed test files changed post-seal.
4. Record command transcript and resulting commit hash.
5. If any rule fails, set committed=false with blockingReasons.

Return JSON only.`}
      </Task>
    </Sequence>
  );
}
