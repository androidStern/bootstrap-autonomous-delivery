// @ts-nocheck
import { Branch, Sequence } from "smithers-orchestrator";
import { plannerAgent } from "./agents";
import type {
  ArchitecturePlanOutput,
  BaselineOutput,
  CommitOutput,
  DiscoverOutput,
  FailingTestsOutput,
  ImplementationOutput,
  QualityGateOutput,
  RedEvidenceOutput,
  ReportOutput,
  ReviewOutput,
  SmokeGateOutput,
  TestPlanOutput,
  ValidationOutput,
} from "./outputs";
import { getOrderedSubtasks, loadRoadmap, resolveReadySubtasks } from "./roadmap";
import type { RoadmapSubtask } from "./roadmap-schema";
import { DiscoverNextSubtask } from "./components/DiscoverNextSubtask";
import { SubtaskPipeline } from "./components/SubtaskPipeline";
import { smithers, tables, Task, Workflow } from "./smithers";
import { WORKFLOW_NAME } from "./config";

const roadmap = loadRoadmap();
const orderedSubtasks = getOrderedSubtasks(roadmap);

function resolveCompletedSubtasks(ctx: any): Set<string> {
  const completed = new Set<string>();

  for (const subtask of orderedSubtasks) {
    const report = ctx.latest(
      tables.report,
      `${subtask.id}:report`,
    ) as ReportOutput | undefined;

    const commit = ctx.latest(
      tables.commit,
      `${subtask.id}:commit-subtask`,
    ) as CommitOutput | undefined;

    if (report?.status === "completed" && commit?.committed === true) {
      completed.add(subtask.id);
    }
  }

  return completed;
}

function pickSelectedSubtask(
  readySubtasks: RoadmapSubtask[],
  discoverOutput: DiscoverOutput | undefined,
): RoadmapSubtask | null {
  if (readySubtasks.length === 0) {
    return null;
  }

  const selectedId = discoverOutput?.selectedSubtaskId;
  if (!selectedId) {
    return readySubtasks[0] ?? null;
  }

  return (
    readySubtasks.find((subtask) => subtask.id === selectedId) ??
    readySubtasks[0] ??
    null
  );
}

export default smithers((ctx: any) => {
  const baselineOutput = ctx.latest(
    tables.baseline,
    "capture-baseline",
  ) as BaselineOutput | undefined;

  const completedSubtasks = resolveCompletedSubtasks(ctx);
  const readySubtasks = resolveReadySubtasks(orderedSubtasks, completedSubtasks);

  const cycle = completedSubtasks.size;
  const discoverNodeId = `discover-next-subtask:${cycle}`;

  const discoverOutput = ctx.latest(
    tables.discover,
    discoverNodeId,
  ) as DiscoverOutput | undefined;

  const selectedSubtask = pickSelectedSubtask(readySubtasks, discoverOutput);
  const allDone = completedSubtasks.size === orderedSubtasks.length;

  const selectedSubtaskId = selectedSubtask?.id;
  const existingReport = selectedSubtaskId
    ? (ctx.latest(
        tables.report,
        `${selectedSubtaskId}:report`,
      ) as ReportOutput | undefined)
    : undefined;
  const architecturePlan = selectedSubtaskId
    ? (ctx.latest(
        tables.architecturePlan,
        `${selectedSubtaskId}:plan-architecture`,
      ) as ArchitecturePlanOutput | undefined)
    : undefined;
  const testPlan = selectedSubtaskId
    ? (ctx.latest(
        tables.testPlan,
        `${selectedSubtaskId}:plan-tests`,
      ) as TestPlanOutput | undefined)
    : undefined;
  const failingTests = selectedSubtaskId
    ? (ctx.latest(
        tables.failingTests,
        `${selectedSubtaskId}:write-failing-tests`,
      ) as FailingTestsOutput | undefined)
    : undefined;
  const redEvidence = selectedSubtaskId
    ? (ctx.latest(
        tables.redEvidence,
        `${selectedSubtaskId}:run-red-tests`,
      ) as RedEvidenceOutput | undefined)
    : undefined;
  const latestImplementation = selectedSubtaskId
    ? (ctx.latest(
        tables.implementation,
        `${selectedSubtaskId}:implement`,
      ) as ImplementationOutput | undefined)
    : undefined;
  const latestQualityGate = selectedSubtaskId
    ? (ctx.latest(
        tables.qualityGate,
        `${selectedSubtaskId}:quality-gate`,
      ) as QualityGateOutput | undefined)
    : undefined;
  const latestValidation = selectedSubtaskId
    ? (ctx.latest(
        tables.validation,
        `${selectedSubtaskId}:validate`,
      ) as ValidationOutput | undefined)
    : undefined;
  const standardReview = selectedSubtaskId
    ? (ctx.latest(
        tables.review,
        `${selectedSubtaskId}:review-standard`,
      ) as ReviewOutput | undefined)
    : undefined;
  const adversarialReview = selectedSubtaskId
    ? (ctx.latest(
        tables.review,
        `${selectedSubtaskId}:review-adversarial`,
      ) as ReviewOutput | undefined)
    : undefined;
  const latestSmokeGate = selectedSubtaskId
    ? (ctx.latest(
        tables.smokeGate,
        `${selectedSubtaskId}:smoke-gate`,
      ) as SmokeGateOutput | undefined)
    : undefined;
  const latestCommit = selectedSubtaskId
    ? (ctx.latest(
        tables.commit,
        `${selectedSubtaskId}:commit-subtask`,
      ) as CommitOutput | undefined)
    : undefined;

  const e03Completed = completedSubtasks.has("E0.3");

  return (
    <Workflow name={WORKFLOW_NAME}>
      <Sequence>
        <Task
          id="capture-baseline"
          output={tables.baseline}
          agent={plannerAgent}
          skipIf={!!baselineOutput}
        >
          {`Capture run baseline for delta quality gates.

Run-start policy:
1. Execute available quality commands:
   - bun run typecheck
   - bun run lint (if script exists)
   - bun run test (if script exists)
2. Record script availability.
3. Normalize fingerprints:
   - Typecheck: TSxxxx + normalized file path.
   - Lint: rule + normalized file path + line.
   - Test: test file + test name + failure signature.
4. If parser reliability is uncertain, set parserReliable=false and provide failClosedReason.

Return JSON only with machine-verifiable fields.`}
        </Task>

        <DiscoverNextSubtask
          discoverNodeId={discoverNodeId}
          cycle={cycle}
          readySubtasks={readySubtasks}
          completedSubtaskIds={[...completedSubtasks]}
        />

        <Branch
          if={allDone || selectedSubtask == null}
          then={
            <Task id="workflow-complete" output={tables.done}>
              {{
                status: allDone ? "completed" : "blocked",
                completedSubtaskCount: completedSubtasks.size,
                remainingSubtaskCount:
                  orderedSubtasks.length - completedSubtasks.size,
                summary: allDone
                  ? "All roadmap subtasks are completed with report status=completed and commit status=committed."
                  : "Workflow is blocked: no dependency-ready subtask is available.",
              }}
            </Task>
          }
          else={
            selectedSubtask ? (
              <SubtaskPipeline
                subtask={selectedSubtask}
                e03Completed={e03Completed}
                baseline={baselineOutput}
                existingReport={existingReport}
                architecturePlan={architecturePlan}
                testPlan={testPlan}
                failingTests={failingTests}
                redEvidence={redEvidence}
                latestImplementation={latestImplementation}
                latestQualityGate={latestQualityGate}
                latestValidation={latestValidation}
                standardReview={standardReview}
                adversarialReview={adversarialReview}
                latestSmokeGate={latestSmokeGate}
                latestCommit={latestCommit}
              />
            ) : undefined
          }
        />
      </Sequence>
    </Workflow>
  );
});
