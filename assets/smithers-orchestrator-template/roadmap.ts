// @ts-nocheck
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  RoadmapSchema,
  type Roadmap,
  type RoadmapSubtask,
} from "./roadmap-schema";
import { ROADMAP_JSON_PATH } from "./config";

const RESOLVED_ROADMAP_JSON_PATH = resolve(
  process.cwd(),
  ROADMAP_JSON_PATH,
);

let cachedRoadmap: Roadmap | null = null;

export function loadRoadmap(): Roadmap {
  if (cachedRoadmap) {
    return cachedRoadmap;
  }

  const raw = readFileSync(RESOLVED_ROADMAP_JSON_PATH, "utf8");
  const parsed = JSON.parse(raw) as unknown;
  cachedRoadmap = RoadmapSchema.parse(parsed);
  return cachedRoadmap;
}

export function getOrderedSubtasks(roadmap: Roadmap): RoadmapSubtask[] {
  return roadmap.epics.flatMap((epic) => epic.subtasks);
}

export function resolveReadySubtasks(
  orderedSubtasks: RoadmapSubtask[],
  completedSubtaskIds: ReadonlySet<string>,
): RoadmapSubtask[] {
  const ready: RoadmapSubtask[] = [];

  for (const subtask of orderedSubtasks) {
    if (completedSubtaskIds.has(subtask.id)) {
      continue;
    }

    const dependenciesMet = subtask.dependsOn.every((dependency) =>
      completedSubtaskIds.has(dependency),
    );

    if (dependenciesMet) {
      ready.push(subtask);
    }
  }

  return ready;
}
