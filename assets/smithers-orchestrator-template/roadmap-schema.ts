// @ts-nocheck
import { z } from "zod";

export const ReferenceSchema = z.object({
  label: z.string().min(1),
  path: z.string().min(1),
});

export const TraceabilitySchema = z.object({
  stories: z.array(z.string()),
  frs: z.array(z.string()),
  enabler: z.boolean().default(false),
});

export const ExecutionHintsSchema = z.object({
  requiresAgentBrowserSmoke: z.boolean(),
  qualityProfile: z.enum(["core", "ui"]),
});

export const RoadmapSubtaskSchema = z.object({
  id: z.string().regex(/^E\d+\.\d+$/),
  epicId: z.string().regex(/^E\d+$/),
  title: z.string().min(1),
  dependsOn: z.array(z.string()),
  references: z.array(ReferenceSchema),
  acceptanceCriteria: z.array(z.string()).min(1),
  requiredTests: z.array(z.string()).min(1),
  traceability: TraceabilitySchema,
  executionHints: ExecutionHintsSchema,
  failureModes: z.array(z.string()).default([]),
});

export const RoadmapEpicSchema = z.object({
  id: z.string().regex(/^E\d+$/),
  title: z.string().min(1),
  dependsOn: z.array(z.string()),
  subtasks: z.array(RoadmapSubtaskSchema).min(1),
});

export const RoadmapSchema = z.object({
  version: z.literal("1.0.0"),
  generatedAt: z.string().datetime(),
  sourceFile: z.string().min(1),
  sourceHierarchy: z.array(z.string()).min(1),
  executionRules: z.array(z.string()).min(1),
  epics: z.array(RoadmapEpicSchema).min(1),
});

export type Roadmap = z.infer<typeof RoadmapSchema>;
export type RoadmapEpic = z.infer<typeof RoadmapEpicSchema>;
export type RoadmapSubtask = z.infer<typeof RoadmapSubtaskSchema>;
