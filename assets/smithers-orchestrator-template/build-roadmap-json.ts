// @ts-nocheck
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import {
  ReferenceSchema,
  RoadmapSchema,
  TraceabilitySchema,
  type Roadmap,
  type RoadmapSubtask,
} from "./roadmap-schema";
import { ROADMAP_JSON_PATH, ROADMAP_MD_PATH } from "./config";

type ParsedSubtask = Omit<RoadmapSubtask, "dependsOn" | "traceability" | "failureModes"> & {
  dependsOn?: string[];
  traceability?: z.infer<typeof TraceabilitySchema>;
  executionHints?: RoadmapSubtask["executionHints"];
  failureModes?: string[];
};

type ParsedEpic = {
  id: string;
  title: string;
  dependsOn: string[];
  subtasks: ParsedSubtask[];
};

type Traceability = z.infer<typeof TraceabilitySchema>;

const SOURCE_PATH = resolve(
  process.cwd(),
  ROADMAP_MD_PATH,
);
const OUTPUT_PATH = resolve(
  process.cwd(),
  ROADMAP_JSON_PATH,
);

const SMOKE_REQUIRED_SUBTASK_IDS = new Set<string>(
  (process.env.SMITHERS_UI_SMOKE_SUBTASKS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
);

function parseCsvCell(cell: string): string[] {
  return cell
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function parseEpicDependencies(markdown: string): Map<string, string[]> {
  const result = new Map<string, string[]>();
  const lines = markdown.split(/\r?\n/);
  let inTable = false;

  for (const line of lines) {
    if (line.trim() === "## Epic Sequence") {
      inTable = true;
      continue;
    }

    if (!inTable) {
      continue;
    }

    if (line.startsWith("---")) {
      break;
    }

    const rowMatch = line.match(/^\|\s*(E\d+)\s*\|\s*[^|]+\|\s*([^|]+)\|\s*$/);
    if (!rowMatch) {
      continue;
    }

    const epicId = rowMatch[1].trim();
    const dependsOnCell = rowMatch[2].trim();
    const dependsOn = dependsOnCell.toLowerCase() === "none" ? [] : parseCsvCell(dependsOnCell);
    result.set(epicId, dependsOn);
  }

  return result;
}

function parseReferences(lines: string[], startIndex: number): { references: z.infer<typeof ReferenceSchema>[]; nextIndex: number } {
  const references: z.infer<typeof ReferenceSchema>[] = [];
  let index = startIndex;

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line.startsWith("- ")) {
      break;
    }

    const linkMatch = line.match(/^- \[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      references.push({ label: linkMatch[1].trim(), path: linkMatch[2].trim() });
    } else {
      references.push({ label: line.slice(2).trim(), path: line.slice(2).trim() });
    }

    index += 1;
  }

  return { references, nextIndex: index };
}

function parseNumberedList(lines: string[], startIndex: number): { values: string[]; nextIndex: number } {
  const values: string[] = [];
  let index = startIndex;

  while (index < lines.length) {
    const line = lines[index].trim();
    const numberedMatch = line.match(/^\d+\.\s+(.+)$/);
    if (!numberedMatch) {
      break;
    }
    values.push(numberedMatch[1].trim());
    index += 1;
  }

  return { values, nextIndex: index };
}

function parseFailureModesByEpic(markdown: string): Map<string, string[]> {
  const result = new Map<string, string[]>();
  const regex = /E(\d+)-specific failure modes:\n((?:- .*\n)+)/g;

  for (const match of markdown.matchAll(regex)) {
    const epicId = `E${match[1]}`;
    const lines = match[2]
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith("- "))
      .map((line) => line.slice(2).trim());

    if (lines.length > 0) {
      result.set(epicId, lines);
    }
  }

  return result;
}

function parseTraceability(markdown: string): Map<string, Traceability> {
  const lines = markdown.split(/\r?\n/);
  const map = new Map<string, Traceability>();
  let inTable = false;

  for (const line of lines) {
    if (line.trim() === "## Subtask-to-Requirement Traceability") {
      inTable = true;
      continue;
    }

    if (!inTable) {
      continue;
    }

    if (line.startsWith("## ") && line.trim() !== "## Subtask-to-Requirement Traceability") {
      break;
    }

    const rowMatch = line.match(/^\|\s*(E\d+\.\d+)\s*\|\s*([^|]+)\|\s*([^|]+)\|/);
    if (!rowMatch) {
      continue;
    }

    const subtaskId = rowMatch[1].trim();
    const storyCell = rowMatch[2].trim();
    const frCell = rowMatch[3].trim();

    const stories = Array.from(storyCell.matchAll(/ST-[A-Z0-9]+/g)).map((match) => match[0]);
    const frs = Array.from(frCell.matchAll(/FR-[0-9A-Z]+/g)).map((match) => match[0]);
    const enabler = /ENABLER/i.test(frCell);

    map.set(subtaskId, { stories, frs, enabler });
  }

  return map;
}

function parseEpics(markdown: string, epicDependsOn: Map<string, string[]>): ParsedEpic[] {
  const lines = markdown.split(/\r?\n/);
  const epics: ParsedEpic[] = [];

  let currentEpic: ParsedEpic | null = null;
  let index = 0;

  while (index < lines.length) {
    const rawLine = lines[index];
    const line = rawLine.trim();

    const epicMatch = line.match(/^##\s+(E\d+):\s+(.+)$/);
    if (epicMatch) {
      if (currentEpic) {
        epics.push(currentEpic);
      }
      const epicId = epicMatch[1].trim();
      currentEpic = {
        id: epicId,
        title: epicMatch[2].trim(),
        dependsOn: epicDependsOn.get(epicId) ?? [],
        subtasks: [],
      };
      index += 1;
      continue;
    }

    if (!currentEpic) {
      index += 1;
      continue;
    }

    const subtaskMatch = line.match(/^###\s+Subtask\s+(E\d+\.\d+):\s+(.+)$/);
    if (!subtaskMatch) {
      index += 1;
      continue;
    }

    const subtaskId = subtaskMatch[1].trim();
    const subtaskTitle = subtaskMatch[2].trim();

    const subtask: ParsedSubtask = {
      id: subtaskId,
      epicId: currentEpic.id,
      title: subtaskTitle,
      references: [],
      acceptanceCriteria: [],
      requiredTests: [],
    };

    index += 1;

    while (index < lines.length) {
      const innerLine = lines[index].trim();

      if (innerLine.startsWith("### Subtask ") || innerLine.startsWith("## ")) {
        break;
      }

      if (innerLine === "References:") {
        const parsed = parseReferences(lines, index + 1);
        subtask.references = parsed.references;
        index = parsed.nextIndex;
        continue;
      }

      if (innerLine === "Acceptance criteria:") {
        const parsed = parseNumberedList(lines, index + 1);
        subtask.acceptanceCriteria = parsed.values;
        index = parsed.nextIndex;
        continue;
      }

      if (innerLine === "Required tests:") {
        const parsed = parseNumberedList(lines, index + 1);
        subtask.requiredTests = parsed.values;
        index = parsed.nextIndex;
        continue;
      }

      index += 1;
    }

    currentEpic.subtasks.push(subtask);
  }

  if (currentEpic) {
    epics.push(currentEpic);
  }

  return epics;
}

function applyDependencies(epics: ParsedEpic[]): void {
  const epicLastSubtask = new Map<string, string>();

  for (const epic of epics) {
    const lastSubtask = epic.subtasks.at(-1);
    if (lastSubtask) {
      epicLastSubtask.set(epic.id, lastSubtask.id);
    }
  }

  for (const epic of epics) {
    for (let index = 0; index < epic.subtasks.length; index += 1) {
      const subtask = epic.subtasks[index];
      const dependencies: string[] = [];

      if (index > 0) {
        dependencies.push(epic.subtasks[index - 1].id);
      } else {
        for (const dependencyEpicId of epic.dependsOn) {
          const dependencySubtask = epicLastSubtask.get(dependencyEpicId);
          if (dependencySubtask) {
            dependencies.push(dependencySubtask);
          }
        }
      }

      subtask.dependsOn = dependencies;
    }
  }
}

function attachTraceability(epics: ParsedEpic[], traceabilityMap: Map<string, Traceability>): void {
  for (const epic of epics) {
    for (const subtask of epic.subtasks) {
      subtask.traceability =
        traceabilityMap.get(subtask.id) ?? {
          stories: [],
          frs: [],
          enabler: false,
        };
    }
  }
}

function attachFailureModes(epics: ParsedEpic[], failureModesByEpic: Map<string, string[]>): void {
  for (const epic of epics) {
    const failureModes = failureModesByEpic.get(epic.id) ?? [];
    for (const subtask of epic.subtasks) {
      subtask.failureModes = failureModes;
    }
  }
}

function attachExecutionHints(epics: ParsedEpic[]): void {
  for (const epic of epics) {
    for (const subtask of epic.subtasks) {
      const requiresAgentBrowserSmoke = SMOKE_REQUIRED_SUBTASK_IDS.has(subtask.id);
      subtask.executionHints = {
        requiresAgentBrowserSmoke,
        qualityProfile: requiresAgentBrowserSmoke ? "ui" : "core",
      };
    }
  }
}

function finalizeRoadmap(epics: ParsedEpic[]): Roadmap {
  const roadmap: Roadmap = {
    version: "1.0.0",
    generatedAt: new Date().toISOString(),
    sourceFile: ROADMAP_MD_PATH,
    sourceHierarchy: [
      "PRD.md",
      "Stories.md",
      "Technical-Plan.md",
      "API-Surface.md",
      "ADR set",
      "Testing-Blueprint.md",
    ],
    executionRules: [
      "Brownfield migration is first: move to mandated stack before domain feature implementation.",
      "Every epic is executed test-first with autonomous checkpoints and no human approval pauses.",
      "Test sealing rule: once red tests reach the test-seal checkpoint, they are immutable for that epic.",
      "No UI-only enforcement for ACL, privacy, lifecycle, or reveal rules.",
      "Convex local-only workflows for dev/test.",
    ],
    epics: epics.map((epic) => ({
      id: epic.id,
      title: epic.title,
      dependsOn: epic.dependsOn,
      subtasks: epic.subtasks.map((subtask) => ({
        id: subtask.id,
        epicId: subtask.epicId,
        title: subtask.title,
        dependsOn: subtask.dependsOn ?? [],
        references: subtask.references,
        acceptanceCriteria: subtask.acceptanceCriteria,
        requiredTests: subtask.requiredTests,
        traceability:
          subtask.traceability ??
          ({
            stories: [],
            frs: [],
            enabler: false,
          } satisfies Traceability),
        executionHints:
          subtask.executionHints ??
          ({
            requiresAgentBrowserSmoke: false,
            qualityProfile: "core",
          } satisfies RoadmapSubtask["executionHints"]),
        failureModes: subtask.failureModes ?? [],
      })),
    })),
  };

  return RoadmapSchema.parse(roadmap);
}

function main(): void {
  if (SMOKE_REQUIRED_SUBTASK_IDS.size === 0) {
    // eslint-disable-next-line no-console
    console.warn(
      "SMITHERS_UI_SMOKE_SUBTASKS is empty; all subtasks will default to requiresAgentBrowserSmoke=false.",
    );
  }

  const markdown = readFileSync(SOURCE_PATH, "utf8");
  const epicDependsOn = parseEpicDependencies(markdown);
  const traceabilityMap = parseTraceability(markdown);
  const failureModesByEpic = parseFailureModesByEpic(markdown);

  const epics = parseEpics(markdown, epicDependsOn);
  applyDependencies(epics);
  attachTraceability(epics, traceabilityMap);
  attachFailureModes(epics, failureModesByEpic);
  attachExecutionHints(epics);

  const roadmap = finalizeRoadmap(epics);
  writeFileSync(OUTPUT_PATH, `${JSON.stringify(roadmap, null, 2)}\n`, "utf8");

  const subtaskCount = roadmap.epics.reduce((count, epic) => count + epic.subtasks.length, 0);
  // eslint-disable-next-line no-console
  console.log(`Generated ${OUTPUT_PATH} with ${roadmap.epics.length} epics and ${subtaskCount} subtasks.`);
}

main();
