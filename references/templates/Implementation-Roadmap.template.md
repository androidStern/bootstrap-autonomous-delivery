# <Feature Name> Implementation Roadmap

Status: Draft
Date: <YYYY-MM-DD>

## Source Hierarchy
1. PRD.md
2. Stories.md
3. Technical-Plan.md
4. API-Surface.md
5. adr/
6. Testing-Blueprint.md

## Execution Rules
1. Test-first implementation.
2. Sealed tests immutable after red-test seal.
3. No UI-only policy enforcement.
4. Local-first dev/test runtime (if required by project).

## Epic Sequence
| Epic | Name | Depends On |
| --- | --- | --- |
| E0 | <name> | none |

## E0: <Epic Name>

### Subtask E0.1: <title>
References:
- [PRD](./PRD.md)
- [Stories](./Stories.md)

Acceptance criteria:
1. AC-PLACEHOLDER-1: Replace with concrete criterion.
2. AC-PLACEHOLDER-2: Replace with concrete criterion.

Required tests:
1. TEST-PLACEHOLDER-1: Replace with concrete test.
2. TEST-PLACEHOLDER-2: Replace with concrete test.

### AI Agent Prompt for E0
```text
Implement Epic E0 using test-first flow.
1) Produce architecture plan.
2) Produce test plan.
3) Write failing tests and prove RED.
4) Implement until gates pass.
5) Run architecture review for boundary quality and anti-cheating checks.
```

## Subtask-to-Requirement Traceability
| Subtask ID | Story IDs | FR IDs |
| --- | --- | --- |
| E0.1 | ST-01 | FR-01 |
