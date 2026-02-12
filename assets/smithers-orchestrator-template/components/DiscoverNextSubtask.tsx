// @ts-nocheck
import { plannerAgent } from "../agents";
import { Task } from "../smithers";
import type { RoadmapSubtask } from "../roadmap-schema";
import { tables } from "../smithers";

interface DiscoverNextSubtaskProps {
  discoverNodeId: string;
  cycle: number;
  readySubtasks: RoadmapSubtask[];
  completedSubtaskIds: string[];
}

function formatReadySubtasks(readySubtasks: RoadmapSubtask[]): string {
  return JSON.stringify(
    readySubtasks.map((subtask) => ({
      id: subtask.id,
      title: subtask.title,
      dependsOn: subtask.dependsOn,
      traceability: subtask.traceability,
      executionHints: subtask.executionHints,
      failureModes: subtask.failureModes,
      acceptanceCriteria: subtask.acceptanceCriteria,
      requiredTests: subtask.requiredTests,
    })),
    null,
    2,
  );
}

export function DiscoverNextSubtask({
  discoverNodeId,
  cycle,
  readySubtasks,
  completedSubtaskIds,
}: DiscoverNextSubtaskProps) {
  if (readySubtasks.length === 0) {
    return (
      <Task id={discoverNodeId} output={tables.discover}>
        {{
          cycle,
          readySubtaskIds: [],
          selectedSubtaskId: null,
          rationale:
            "No dependency-ready subtasks remain. Workflow is either complete or blocked by unresolved dependency graph state.",
          blockedSummary:
            "No subtasks are currently dependency-ready; inspect roadmap dependency graph and prior subtask reports.",
        }}
      </Task>
    );
  }

  if (readySubtasks.length === 1) {
    const only = readySubtasks[0]!;
    return (
      <Task id={discoverNodeId} output={tables.discover}>
        {{
          cycle,
          readySubtaskIds: [only.id],
          selectedSubtaskId: only.id,
          rationale: `Only one subtask is dependency-ready in this cycle (${only.id}).`,
          blockedSummary: null,
        }}
      </Task>
    );
  }

  return (
    <Task id={discoverNodeId} output={tables.discover} agent={plannerAgent}>
      {`Select the single next subtask to execute for this implementation cycle.

Cycle: ${cycle}
Already completed subtask IDs:
${JSON.stringify(completedSubtaskIds, null, 2)}

Dependency-ready candidate subtasks:
${formatReadySubtasks(readySubtasks)}

Selection policy:
1. Prefer highest risk-reduction and architecture-unblocking impact.
2. Respect source hierarchy constraints and hard FR/ADR dependencies.
3. Prefer deterministic progress over broad scope.
4. Do not select a subtask that is not in readySubtaskIds.

Output JSON exactly matching schema with:
- selectedSubtaskId set to one candidate id
- rationale describing why it was selected now
- blockedSummary null unless there is a detected blocker.`}
    </Task>
  );
}
