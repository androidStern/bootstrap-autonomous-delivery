import type { TraceSpan } from "@evilmartians/agent-prism-types";
import { useEffect, useMemo, useState } from "react";

import { TraceViewer, type TraceViewerData } from "../agent-prism/components/TraceViewer/TraceViewer";

type RunListItem = {
  runId: string;
  status: string;
  startedAtMs: number | null;
  lastEventAtMs: number | null;
  activeNodeIds: string[];
  totalEvents: number;
};

type WireTraceSpan = Omit<TraceSpan, "startTime" | "endTime" | "children"> & {
  startTimeMs: number;
  endTimeMs: number;
  children?: WireTraceSpan[];
};

type RunTraceResponse = {
  runId: string;
  status: string;
  startedAtMs: number | null;
  updatedAtMs: number | null;
  totalEvents: number;
  data: Array<{
    traceRecord: TraceViewerData["traceRecord"];
    spans: WireTraceSpan[];
  }>;
};

const POLL_MS = 2500;

type PhaseId = "research" | "plan" | "tests" | "implement" | "gates";
type PhaseState = "idle" | "running" | "warning" | "error" | "done";

type PhaseProgress = {
  id: PhaseId;
  label: string;
  status: PhaseState;
  matchedCount: number;
};

function hydrateTraceSpan(span: WireTraceSpan): TraceSpan {
  const { startTimeMs, endTimeMs, children, ...rest } = span;
  return {
    ...rest,
    startTime: new Date(startTimeMs),
    endTime: new Date(endTimeMs),
    children: children?.map(hydrateTraceSpan),
  };
}

function statusClass(status: string): string {
  if (status === "failed" || status === "error") return "run-status run-status--error";
  if (status === "completed") return "run-status run-status--ok";
  if (status === "waiting-approval" || status === "cancelled") return "run-status run-status--warn";
  return "run-status run-status--pending";
}

function formatDateTime(ts: number | null): string {
  if (!ts) return "n/a";
  return new Date(ts).toLocaleString();
}

function flattenSpans(spans: TraceSpan[]): TraceSpan[] {
  const result: TraceSpan[] = [];
  const queue = [...spans];

  while (queue.length > 0) {
    const next = queue.shift();
    if (!next) continue;
    result.push(next);
    if (next.children?.length) {
      queue.push(...next.children);
    }
  }

  return result;
}

function cloneWithFilteredChildren(
  span: TraceSpan,
  predicate: (span: TraceSpan) => boolean,
): TraceSpan | null {
  const filteredChildren = span.children
    ?.map((child) => cloneWithFilteredChildren(child, predicate))
    .filter((child): child is TraceSpan => Boolean(child));

  const matches = predicate(span);
  if (!matches && (!filteredChildren || filteredChildren.length === 0)) {
    return null;
  }

  return {
    ...span,
    children: filteredChildren,
  };
}

function filterSpanTree(spans: TraceSpan[], predicate: (span: TraceSpan) => boolean): TraceSpan[] {
  return spans
    .map((span) => cloneWithFilteredChildren(span, predicate))
    .filter((span): span is TraceSpan => Boolean(span));
}

function countSpans(spans: TraceSpan[]): number {
  return flattenSpans(spans).length;
}

function getNodeId(span: TraceSpan): string {
  const value = span.attributes?.find((attribute) => attribute.key === "smithers.node_id")?.value?.stringValue;
  return typeof value === "string" ? value : "";
}

function isErrorOrWarning(status: TraceSpan["status"]): boolean {
  return status === "error" || status === "warning";
}

function isActiveStatus(status: TraceSpan["status"]): boolean {
  return status === "pending";
}

function phaseStateFromSpans(spans: TraceSpan[]): PhaseState {
  if (spans.length === 0) return "idle";
  if (spans.some((span) => span.status === "error")) return "error";
  if (spans.some((span) => span.status === "warning")) return "warning";
  if (spans.some((span) => span.status === "pending")) return "running";
  return "done";
}

function phaseClass(status: PhaseState): string {
  switch (status) {
    case "done":
      return "phase-chip phase-chip--done";
    case "running":
      return "phase-chip phase-chip--running";
    case "warning":
      return "phase-chip phase-chip--warning";
    case "error":
      return "phase-chip phase-chip--error";
    default:
      return "phase-chip phase-chip--idle";
  }
}

function phaseProgressForSpans(spans: TraceSpan[]): PhaseProgress[] {
  const all = flattenSpans(spans);
  const leafNodes = all.filter((span) => !span.children?.length);
  const byNode = leafNodes.map((span) => ({ span, nodeId: getNodeId(span) }));

  const phases: Array<{ id: PhaseId; label: string; match: (nodeId: string) => boolean }> = [
    { id: "research", label: "Research", match: (nodeId) => nodeId.includes(":research") },
    {
      id: "plan",
      label: "Plan",
      match: (nodeId) =>
        nodeId.includes(":plan-architecture") ||
        nodeId.includes(":approve-architecture") ||
        nodeId.includes(":plan-tests") ||
        nodeId.includes(":approve-test-plan"),
    },
    {
      id: "tests",
      label: "Red Tests",
      match: (nodeId) =>
        nodeId.includes(":write-failing-tests") || nodeId.includes(":run-red-tests") || nodeId.includes(":seal-tests"),
    },
    { id: "implement", label: "Implement", match: (nodeId) => nodeId.includes(":implement") },
    {
      id: "gates",
      label: "Gates",
      match: (nodeId) =>
        nodeId.includes(":quality-gate") ||
        nodeId.includes(":validate") ||
        nodeId.includes(":review-standard") ||
        nodeId.includes(":review-adversarial") ||
        nodeId.includes(":smoke-gate") ||
        nodeId.includes(":report") ||
        nodeId.includes(":commit-subtask"),
    },
  ];

  return phases.map((phase) => {
    const matches = byNode.filter(({ nodeId }) => phase.match(nodeId)).map(({ span }) => span);
    return {
      id: phase.id,
      label: phase.label,
      status: phaseStateFromSpans(matches),
      matchedCount: matches.length,
    };
  });
}

function selectPreferredSpanId(spans: TraceSpan[]): string | undefined {
  const all = flattenSpans(spans);
  const active = all.filter((span) => span.status === "pending");
  if (active.length > 0) {
    const sorted = [...active].sort((a, b) => b.startTime.getTime() - a.startTime.getTime());
    return sorted[0]?.id;
  }

  const problematic = all.filter((span) => isErrorOrWarning(span.status));
  if (problematic.length > 0) {
    return problematic[0]?.id;
  }

  return spans[0]?.id;
}

export function App() {
  const [runs, setRuns] = useState<RunListItem[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [traceResponse, setTraceResponse] = useState<RunTraceResponse | null>(null);
  const [error, setError] = useState<string>("");
  const [showActiveOnly, setShowActiveOnly] = useState(false);
  const [showProblemsOnly, setShowProblemsOnly] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadRuns() {
      try {
        const response = await fetch("/api/runs");
        if (!response.ok) {
          throw new Error(`Failed to load runs (${response.status})`);
        }
        const nextRuns = (await response.json()) as RunListItem[];
        if (!mounted) return;
        setRuns(nextRuns);
        if (!selectedRunId && nextRuns.length > 0) {
          setSelectedRunId(nextRuns[0]?.runId ?? "");
        }
      } catch (nextError) {
        if (!mounted) return;
        setError(nextError instanceof Error ? nextError.message : String(nextError));
      }
    }

    void loadRuns();
    const timer = window.setInterval(() => void loadRuns(), POLL_MS);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [selectedRunId]);

  useEffect(() => {
    if (!selectedRunId) {
      setTraceResponse(null);
      return;
    }

    let mounted = true;

    async function loadTrace() {
      try {
        const response = await fetch(`/api/runs/${encodeURIComponent(selectedRunId)}`);
        if (!response.ok) {
          throw new Error(`Failed to load trace (${response.status})`);
        }
        const payload = (await response.json()) as RunTraceResponse;
        if (!mounted) return;
        setTraceResponse(payload);
        setError("");
      } catch (nextError) {
        if (!mounted) return;
        setError(nextError instanceof Error ? nextError.message : String(nextError));
      }
    }

    void loadTrace();
    const timer = window.setInterval(() => void loadTrace(), POLL_MS);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [selectedRunId]);

  const hydratedData = useMemo<TraceViewerData[]>(() => {
    if (!traceResponse) return [];
    return traceResponse.data.map((trace) => ({
      traceRecord: trace.traceRecord,
      spans: trace.spans.map(hydrateTraceSpan),
    }));
  }, [traceResponse]);

  const viewerData = useMemo<TraceViewerData[]>(() => {
    if (hydratedData.length === 0) return [];

    const requiresFilter = showActiveOnly || showProblemsOnly;
    if (!requiresFilter) return hydratedData;

    const predicate = (span: TraceSpan) => {
      const activeMatch = showActiveOnly ? isActiveStatus(span.status) : false;
      const problemMatch = showProblemsOnly ? isErrorOrWarning(span.status) : false;
      return activeMatch || problemMatch;
    };

    return hydratedData.map((trace) => {
      const filteredSpans = filterSpanTree(trace.spans, predicate);
      return {
        ...trace,
        traceRecord: {
          ...trace.traceRecord,
          spansCount: countSpans(filteredSpans),
        },
        spans: filteredSpans,
      };
    });
  }, [hydratedData, showActiveOnly, showProblemsOnly]);

  const phaseProgress = useMemo<PhaseProgress[]>(() => {
    const rootSpans = hydratedData[0]?.spans ?? [];
    return phaseProgressForSpans(rootSpans);
  }, [hydratedData]);

  const preferredSelectedSpanId = useMemo(() => {
    const rootSpans = viewerData[0]?.spans ?? [];
    return selectPreferredSpanId(rootSpans);
  }, [viewerData]);

  const activeCount = useMemo(() => {
    const spans = hydratedData[0]?.spans ?? [];
    return flattenSpans(spans).filter((span) => span.status === "pending").length;
  }, [hydratedData]);

  const problemCount = useMemo(() => {
    const spans = hydratedData[0]?.spans ?? [];
    return flattenSpans(spans).filter((span) => isErrorOrWarning(span.status)).length;
  }, [hydratedData]);

  return (
    <div className="visualizer-page">
      <header className="visualizer-header">
        <div className="visualizer-title-wrap">
          <h1>Smithers Agent Prism</h1>
          <p>Live sidecar view of node/subtask activity from .smithers stream events</p>
        </div>

        <div className="visualizer-controls">
          <label htmlFor="run-select">Run</label>
          <select
            id="run-select"
            value={selectedRunId}
            onChange={(event) => setSelectedRunId(event.target.value)}
          >
            {runs.map((run) => (
              <option key={run.runId} value={run.runId}>
                {run.runId}
              </option>
            ))}
          </select>
        </div>
      </header>

      {traceResponse && (
        <section className="visualizer-summary">
          <div className={statusClass(traceResponse.status)}>{traceResponse.status}</div>
          <div>Events: {traceResponse.totalEvents}</div>
          <div>Started: {formatDateTime(traceResponse.startedAtMs)}</div>
          <div>Updated: {formatDateTime(traceResponse.updatedAtMs)}</div>
          <div className="visualizer-filter-controls">
            <button
              className={showActiveOnly ? "filter-chip filter-chip--on" : "filter-chip"}
              type="button"
              onClick={() => setShowActiveOnly((prev) => !prev)}
            >
              Active only ({activeCount})
            </button>
            <button
              className={showProblemsOnly ? "filter-chip filter-chip--on" : "filter-chip"}
              type="button"
              onClick={() => setShowProblemsOnly((prev) => !prev)}
            >
              Problems only ({problemCount})
            </button>
          </div>
        </section>
      )}

      {phaseProgress.length > 0 && (
        <section className="phase-strip" aria-label="phase-progress">
          {phaseProgress.map((phase) => (
            <div className={phaseClass(phase.status)} key={phase.id}>
              <span>{phase.label}</span>
              <small>{phase.matchedCount}</small>
            </div>
          ))}
        </section>
      )}

      {error && <div className="visualizer-error">{error}</div>}

      {viewerData.length > 0 ? (
        <TraceViewer data={viewerData} preferredSelectedSpanId={preferredSelectedSpanId} />
      ) : (
        <div className="visualizer-placeholder">No trace data available yet.</div>
      )}
    </div>
  );
}
