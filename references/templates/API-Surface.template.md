# <Feature Name> API Surface (Framework-Agnostic)

Status: Draft
Date: <YYYY-MM-DD>

## 1) Boundary Model
1. Edge adapter boundary:
2. Application service boundary:
3. Domain boundary:

## 2) Shared Contract Artifacts
1. RequestContext
2. Result<T,E>
3. DomainError
4. PrincipalType
5. CapabilitySet

## 3) Query API Surface (Normative)
1. get<...>:
2. list<...>:

## 4) Command API Surface (Normative)
1. create<...>:
2. submit<...>:
3. review<...>:

## 5) Error Taxonomy
1. AUTH_REQUIRED
2. FORBIDDEN
3. VALIDATION_ERROR
4. CONFLICT
5. NOT_FOUND
6. INTERNAL

## 6) Compatibility Rules
1. Additive fields are non-breaking.
2. Enum value semantic changes are breaking.
3. Capability semantic changes are breaking without version bump.

## 7) Event Contract Policy
1. Event schema stability requirements:
2. Versioning policy:
