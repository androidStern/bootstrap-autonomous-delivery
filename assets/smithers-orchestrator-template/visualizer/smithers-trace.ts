import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import type { TraceRecord, TraceSpan, TraceSpanStatus } from "@evilmartians/agent-prism-types";

type JsonObject = Record<string, unknown>;

export type StreamEvent = {
  type: string;
  runId: string;
  timestampMs: number;
  nodeId?: string;
  iteration?: number;
  attempt?: number;
  frameNo?: number;
  status?: string;
  error?: { message?: string } | string;
  [key: string]: unknown;
};

type NodeExecution = {
  id: string;
  nodeId: string;
  iteration: number;
  attempt: number;
  startMs: number;
  endMs: number;
  status: TraceSpanStatus;
  errorMessage?: string;
  events: StreamEvent[];
};

export type RunListItem = {
  runId: string;
  status: string;
  startedAtMs: number | null;
  lastEventAtMs: number | null;
  activeNodeIds: string[];
  totalEvents: number;
};

export type WireTraceSpan = Omit<TraceSpan, "startTime" | "endTime" | "children"> & {
  startTimeMs: number;
  endTimeMs: number;
  children?: WireTraceSpan[];
};

export type TraceViewerDataWire = {
  traceRecord: TraceRecord;
  spans: WireTraceSpan[];
};

export type RunTraceResponse = {
  runId: string;
  status: string;
  startedAtMs: number | null;
  updatedAtMs: number | null;
  totalEvents: number;
  data: TraceViewerDataWire[];
  recentEvents: StreamEvent[];
};

export function executionsDir(rootDir: string): string {
  return join(rootDir, ".smithers", "executions");
}

export function runStreamPath(rootDir: string, runId: string): string {
  return join(executionsDir(rootDir), runId, "logs", "stream.ndjson");
}

function maybeReadEvents(streamPath: string): StreamEvent[] {
  if (!existsSync(streamPath)) {
    return [];
  }

  const rows = readFileSync(streamPath, "utf8").split(/\r?\n/).filter(Boolean);
  const events: StreamEvent[] = [];

  for (const row of rows) {
    try {
      const parsed = JSON.parse(row) as JsonObject;
      if (typeof parsed.type !== "string") continue;
      if (typeof parsed.runId !== "string") continue;
      if (typeof parsed.timestampMs !== "number") continue;
      events.push(parsed as unknown as StreamEvent);
    } catch {
      // Ignore malformed lines in live files.
    }
  }

  return events.sort((a, b) => a.timestampMs - b.timestampMs);
}

function deriveRunStatus(events: StreamEvent[]): string {
  let status = "running";

  for (const event of events) {
    if (event.type === "RunFailed") status = "failed";
    if (event.type === "RunCancelled") status = "cancelled";
    if (event.type === "RunFinished" || event.type === "RunCompleted") status = "completed";
    if (event.type === "RunStatusChanged" && typeof event.status === "string") status = event.status;
  }

  return status;
}

function statusToTraceStatus(status: string): TraceSpanStatus {
  if (status === "failed" || status === "error") return "error";
  if (status === "cancelled" || status === "waiting-approval") return "warning";
  if (status === "completed") return "success";
  return "pending";
}

function eventNodeKey(event: StreamEvent): string {
  const iteration = typeof event.iteration === "number" ? event.iteration : 0;
  const attempt = typeof event.attempt === "number" ? event.attempt : 1;
  return `${event.nodeId ?? "unknown"}|${iteration}|${attempt}`;
}

function getErrorMessage(error: unknown): string | undefined {
  if (typeof error === "string") return error;
  if (!error || typeof error !== "object") return undefined;
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" ? message : undefined;
}

function formatTimestamp(ms: number): string {
  return new Date(ms).toISOString();
}

function formatDuration(ms: number): string {
  const safeMs = Math.max(1, ms);
  const seconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }
  return `${seconds}s`;
}

function formatEventTrail(events: StreamEvent[]): string {
  const sorted = [...events].sort((a, b) => a.timestampMs - b.timestampMs);
  if (sorted.length === 0) return "none";
  return sorted
    .slice(-8)
    .map((event) => `${event.type}@${formatTimestamp(event.timestampMs)}`)
    .join(" -> ");
}

function executionToSpan(execution: NodeExecution): TraceSpan {
  const title = `${execution.nodeId} (iter ${execution.iteration}, attempt ${execution.attempt})`;
  const type = execution.nodeId.includes("review")
    ? "guardrail"
    : execution.nodeId.includes("smoke")
      ? "tool_execution"
      : execution.nodeId.includes("commit")
        ? "event"
        : "chain_operation";

  const attributes: TraceSpan["attributes"] = [
    { key: "smithers.node_id", value: { stringValue: execution.nodeId } },
    { key: "smithers.iteration", value: { intValue: String(execution.iteration) } },
    { key: "smithers.attempt", value: { intValue: String(execution.attempt) } },
  ];

  if (execution.errorMessage) {
    attributes.push({
      key: "smithers.error_message",
      value: { stringValue: execution.errorMessage.slice(0, 4000) },
    });
  }

  const raw = JSON.stringify(
    {
      nodeId: execution.nodeId,
      iteration: execution.iteration,
      attempt: execution.attempt,
      status: execution.status,
      startMs: execution.startMs,
      endMs: execution.endMs,
      durationMs: Math.max(1, execution.endMs - execution.startMs),
      events: execution.events,
      errorMessage: execution.errorMessage,
    },
    null,
    2,
  );

  const input = [
    `Node: ${execution.nodeId}`,
    `Iteration: ${execution.iteration}`,
    `Attempt: ${execution.attempt}`,
    `Started: ${formatTimestamp(execution.startMs)}`,
    `Event trail: ${formatEventTrail(execution.events)}`,
  ].join("\n");

  const output = [
    `Status: ${execution.status}`,
    `Finished: ${formatTimestamp(execution.endMs)}`,
    `Duration: ${formatDuration(Math.max(1, execution.endMs - execution.startMs))}`,
    execution.errorMessage ? `Error: ${execution.errorMessage}` : "Error: none",
  ].join("\n");

  return {
    id: execution.id,
    title,
    startTime: new Date(execution.startMs),
    endTime: new Date(execution.endMs),
    duration: Math.max(1, execution.endMs - execution.startMs),
    type,
    raw,
    attributes,
    status: execution.status,
    input,
    output,
  };
}

function aggregateStatus(children: TraceSpan[]): TraceSpanStatus {
  if (children.some((span) => span.status === "error")) return "error";
  if (children.some((span) => span.status === "pending")) return "pending";
  if (children.some((span) => span.status === "warning")) return "warning";
  return "success";
}

function countSpans(spans: TraceSpan[]): number {
  let total = 0;
  const stack = [...spans];

  while (stack.length > 0) {
    const next = stack.pop();
    if (!next) continue;
    total += 1;
    if (next.children?.length) {
      stack.push(...next.children);
    }
  }

  return total;
}

function toWireSpan(span: TraceSpan): WireTraceSpan {
  const children = span.children?.map(toWireSpan);
  const { startTime, endTime, ...rest } = span;

  return {
    ...rest,
    startTimeMs: startTime.getTime(),
    endTimeMs: endTime.getTime(),
    children,
  };
}

function buildNodeExecutions(events: StreamEvent[], nowMs: number): NodeExecution[] {
  const executions: NodeExecution[] = [];
  const active = new Map<string, NodeExecution>();
  let sequence = 0;

  for (const event of events) {
    const isNodeEvent = typeof event.nodeId === "string";
    if (!isNodeEvent) continue;

    const key = eventNodeKey(event);
    const iteration = typeof event.iteration === "number" ? event.iteration : 0;
    const attempt = typeof event.attempt === "number" ? event.attempt : 1;

    if (event.type === "NodeStarted") {
      const previous = active.get(key);
      if (previous) {
        previous.endMs = event.timestampMs;
        previous.status = "warning";
        executions.push(previous);
      }

      active.set(key, {
        id: `${key}:${event.timestampMs}:${sequence}`,
        nodeId: event.nodeId as string,
        iteration,
        attempt,
        startMs: event.timestampMs,
        endMs: event.timestampMs,
        status: "pending",
        events: [event],
      });
      sequence += 1;
      continue;
    }

    if (event.type === "NodeFinished" || event.type === "NodeFailed") {
      const resolvedStatus: TraceSpanStatus = event.type === "NodeFinished" ? "success" : "error";
      const existing = active.get(key);

      if (existing) {
        existing.events.push(event);
        existing.endMs = event.timestampMs;
        existing.status = resolvedStatus;
        if (resolvedStatus === "error") {
          existing.errorMessage = getErrorMessage(event.error);
        }
        executions.push(existing);
        active.delete(key);
      } else {
        executions.push({
          id: `${key}:${event.timestampMs}:${sequence}`,
          nodeId: event.nodeId as string,
          iteration,
          attempt,
          startMs: event.timestampMs,
          endMs: event.timestampMs,
          status: resolvedStatus,
          errorMessage: resolvedStatus === "error" ? getErrorMessage(event.error) : undefined,
          events: [event],
        });
        sequence += 1;
      }
      continue;
    }

    if (event.type === "ApprovalRequested" || event.type === "NodeWaitingApproval") {
      executions.push({
        id: `${key}:${event.type}:${event.timestampMs}:${sequence}`,
        nodeId: `${event.nodeId}:${event.type}`,
        iteration,
        attempt,
        startMs: event.timestampMs,
        endMs: event.timestampMs + 1,
        status: event.type === "NodeWaitingApproval" ? "pending" : "warning",
        events: [event],
      });
      sequence += 1;
    }
  }

  for (const lingering of active.values()) {
    lingering.endMs = nowMs;
    lingering.status = "pending";
    executions.push(lingering);
  }

  return executions.sort((a, b) => a.startMs - b.startMs);
}

function createPhaseSpan(phaseId: string, spans: TraceSpan[]): TraceSpan {
  const first = spans[0];
  const last = spans[spans.length - 1];
  const startTime = first?.startTime ?? new Date();
  const endTime = last?.endTime ?? new Date();

  const aggregate = aggregateStatus(spans);
  const totalDuration = Math.max(1, endTime.getTime() - startTime.getTime());
  const eventfulChildren = spans
    .slice(0, 12)
    .map((span) => `${span.title} [${span.status}]`)
    .join("\n");

  return {
    id: `phase:${phaseId}`,
    title: phaseId,
    startTime,
    endTime,
    duration: totalDuration,
    type: "agent_invocation",
    raw: JSON.stringify({ phaseId, childCount: spans.length }),
    status: aggregate,
    input: [`Phase: ${phaseId}`, `Child spans: ${spans.length}`, `Started: ${formatTimestamp(startTime.getTime())}`].join(
      "\n",
    ),
    output: [
      `Status: ${aggregate}`,
      `Duration: ${formatDuration(totalDuration)}`,
      "Children:",
      eventfulChildren || "none",
    ].join("\n"),
    children: spans,
  };
}

export function listRuns(rootDir: string): RunListItem[] {
  const dir = executionsDir(rootDir);
  if (!existsSync(dir)) return [];

  const runIds = readdirSync(dir)
    .filter((entry) => existsSync(runStreamPath(rootDir, entry)))
    .sort((a, b) => statSync(runStreamPath(rootDir, b)).mtimeMs - statSync(runStreamPath(rootDir, a)).mtimeMs);

  return runIds.map((runId) => {
    const events = maybeReadEvents(runStreamPath(rootDir, runId));
    const activeNodeIds = new Set<string>();
    const seenFinishedKeys = new Set<string>();

    for (const event of events) {
      if (typeof event.nodeId !== "string") continue;
      const key = eventNodeKey(event);
      if (event.type === "NodeStarted") activeNodeIds.add(key);
      if (event.type === "NodeFinished" || event.type === "NodeFailed") {
        seenFinishedKeys.add(key);
        activeNodeIds.delete(key);
      }
    }

    return {
      runId,
      status: deriveRunStatus(events),
      startedAtMs: events.find((event) => event.type === "RunStarted")?.timestampMs ?? null,
      lastEventAtMs: events.at(-1)?.timestampMs ?? null,
      activeNodeIds: [...activeNodeIds].map((key) => key.split("|")[0] ?? key),
      totalEvents: events.length,
    };
  });
}

export function buildRunTrace(rootDir: string, runId: string, nowMs: number = Date.now()): RunTraceResponse {
  const events = maybeReadEvents(runStreamPath(rootDir, runId));
  const status = deriveRunStatus(events);
  const startedAtMs = events.find((event) => event.type === "RunStarted")?.timestampMs ?? null;
  const updatedAtMs = events.at(-1)?.timestampMs ?? null;

  const nodeExecutions = buildNodeExecutions(events, nowMs);
  const phaseMap = new Map<string, TraceSpan[]>();

  for (const execution of nodeExecutions) {
    const nodeSpan = executionToSpan(execution);
    const phaseKey = execution.nodeId.includes(":")
      ? (execution.nodeId.split(":")[0] ?? "misc")
      : "system";
    const bucket = phaseMap.get(phaseKey) ?? [];
    bucket.push(nodeSpan);
    phaseMap.set(phaseKey, bucket);
  }

  const phaseSpans = [...phaseMap.entries()]
    .map(([phaseId, spans]) => createPhaseSpan(phaseId, spans))
    .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

  const runStart = startedAtMs ?? events.at(0)?.timestampMs ?? nowMs;
  const reversedEvents = [...events].reverse();
  const terminalEvent = reversedEvents.find(
    (event) =>
      event.type === "RunFailed" ||
      event.type === "RunCancelled" ||
      event.type === "RunFinished" ||
      event.type === "RunCompleted",
  );
  const runEnd = terminalEvent?.timestampMs ?? nowMs;

  const rootSpan: TraceSpan = {
    id: `run:${runId}`,
    title: `Smithers Run ${runId}`,
    startTime: new Date(runStart),
    endTime: new Date(runEnd),
    duration: Math.max(1, runEnd - runStart),
    type: "agent_invocation",
    raw: JSON.stringify({ runId, status, eventCount: events.length }, null, 2),
    status: statusToTraceStatus(status),
    input: [
      `Run id: ${runId}`,
      `Started: ${formatTimestamp(runStart)}`,
      `Total events: ${events.length}`,
      `Phases: ${phaseSpans.length}`,
    ].join("\n"),
    output: [
      `Status: ${status}`,
      `Ended: ${formatTimestamp(runEnd)}`,
      `Duration: ${formatDuration(Math.max(1, runEnd - runStart))}`,
      `Last event: ${events.at(-1)?.type ?? "none"}`,
    ].join("\n"),
    children: phaseSpans,
  };

  const traceRecord: TraceRecord = {
    id: runId,
    name: runId,
    spansCount: countSpans([rootSpan]),
    durationMs: Math.max(1, runEnd - runStart),
    agentDescription: `Smithers execution (${status})`,
    startTime: runStart,
  };

  const data: TraceViewerDataWire[] = [
    {
      traceRecord,
      spans: [toWireSpan(rootSpan)],
    },
  ];

  return {
    runId,
    status,
    startedAtMs,
    updatedAtMs,
    totalEvents: events.length,
    data,
    recentEvents: events.slice(-120),
  };
}
