# Roadmap Compiler Recipe

This recipe describes how to build `Implementation-Roadmap.v1.json` from `Implementation-Roadmap.md`.

## Inputs

1. `Implementation-Roadmap.md`
2. `roadmap-schema.json`

## Compiler responsibilities

1. Parse epic table and capture epic dependencies.
2. Parse subtask sections and extract:
- subtask id
- title
- references
- acceptance criteria
- required tests
3. Build deterministic `dependsOn` graph for subtasks.
4. Parse traceability table (`Story IDs`, `FR IDs`).
5. Attach failure modes and execution hints.
6. Emit normalized JSON matching schema.

## Required JSON fields

Top-level:
1. `version`
2. `generatedAt`
3. `sourceFile`
4. `sourceHierarchy`
5. `executionRules`
6. `epics`

Subtask-level:
1. `id`
2. `epicId`
3. `title`
4. `dependsOn`
5. `references`
6. `acceptanceCriteria`
7. `requiredTests`
8. `traceability`
9. `executionHints`
10. `failureModes`

## Validation

1. Validate JSON against schema.
2. Reject on missing required fields.
3. Reject on unknown enum values.
4. Reject dependency cycles.
