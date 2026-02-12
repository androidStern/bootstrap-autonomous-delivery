// @ts-nocheck
import { Task, createSmithers } from "smithers-orchestrator";
import {
  ApprovalOutput,
  ArchitecturePlanOutput,
  BaselineOutput,
  CommitOutput,
  DiscoverOutput,
  FailingTestsOutput,
  ImplementationOutput,
  QualityGateOutput,
  RedEvidenceOutput,
  ReportOutput,
  ResearchOutput,
  ReviewOutput,
  SmokeGateOutput,
  TestPlanOutput,
  ValidationOutput,
  WorkflowDoneOutput,
} from "./outputs";
import { ORCHESTRATOR_DIR } from "./config";

export { Task };

export const { Workflow, useCtx, smithers, tables } = createSmithers(
  {
    discover: DiscoverOutput,
    baseline: BaselineOutput,
    research: ResearchOutput,
    architecturePlan: ArchitecturePlanOutput,
    approval: ApprovalOutput,
    testPlan: TestPlanOutput,
    failingTests: FailingTestsOutput,
    redEvidence: RedEvidenceOutput,
    implementation: ImplementationOutput,
    qualityGate: QualityGateOutput,
    validation: ValidationOutput,
    review: ReviewOutput,
    smokeGate: SmokeGateOutput,
    report: ReportOutput,
    commit: CommitOutput,
    done: WorkflowDoneOutput,
  },
  {
    dbPath: `./${ORCHESTRATOR_DIR}/workflow.db`,
  },
);
