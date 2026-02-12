# <Feature Name> Testing Blueprint

Status: Draft
Date: <YYYY-MM-DD>

## 1) Goals
1. 
2. 

## 2) Test Stack
1. Unit/integration runner:
2. E2E/smoke runner:
3. Lint/static checks:

## 3) Test Layers
1. L0 static guardrails
2. L1 pure domain deterministic tests
3. L2 backend integration tests
4. L3 adapter parity tests
5. L4 privacy and ACL matrix
6. L5 jobs/reliability tests
7. L6 browser smoke

## 4) Repo Test Layout
1. tests/unit/
2. tests/integration/
3. tests/e2e/
4. tests/helpers/

## 5) Determinism Rules
1. Freeze clocks.
2. Deterministic IDs.
3. Shared retry helper.

## 6) CI Gate Model
1. Pre-commit:
2. PR gate:
3. Merge gate:
4. Nightly gate:

## 7) Done Criteria
1. 
2. 
