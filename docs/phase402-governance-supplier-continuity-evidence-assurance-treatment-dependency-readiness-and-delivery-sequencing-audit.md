# Phase 402 — Treatment Dependency Readiness and Delivery Sequencing Audit

## Purpose
Assess prerequisite readiness and delivery sequencing for treatment plans, including dependency cycles, blocked work, resource assignment overlaps, milestone dates, and schedule slippage. The audit is deterministic and read-only.

## Input
- `treatments[]`: `id`, `owner`, `status`, `dueAt`, optional `plannedStartAt`, `completedAt`, and `dependsOn[]` treatment IDs.
- `resourceAssignments[]`: `id`, `treatmentId`, `resourceId`, `startAt`, `endAt`, and positive `units`.
- `milestones[]`: `id`, `treatmentId`, `plannedAt`, optional `actualAt`.
- Optional `policy.overdueGraceDays` (default 0) and `policy.maxMilestoneLagDays` (default 0).

## Checks
1. Duplicate treatment, assignment, and milestone IDs.
2. Unknown prerequisites, missing owners/due dates, and invalid treatment windows.
3. Dependency cycles and prerequisites not completed before dependent work is scheduled to start.
4. Readiness and blocked-treatment identification.
5. Overlapping time assignments against the same resource identifier.
6. Missing or malformed resource assignments and non-positive units.
7. Missed milestones and actual milestone slippage beyond the configured tolerance.
8. Treatment overdue state and late completion.

## Output and usage
The report includes status (`PASS`, `REVIEW`, or `BLOCKED`), issues, readiness rows, resource assignments, milestone rows, dependency cycles, and summary counts. Duplicate IDs and dependency cycles are blockers. Exit codes: 0 for PASS, 1 for REVIEW, 2 for BLOCKED or invalid invocation.

```sh
node scripts/phase402-governance-supplier-continuity-evidence-assurance-treatment-dependency-readiness-and-delivery-sequencing-audit.mjs --input register.json
node scripts/phase402-governance-supplier-continuity-evidence-assurance-treatment-dependency-readiness-and-delivery-sequencing-audit.mjs --self-test
```

## Limitations
Resource overlaps are warnings only; the audit does not infer capacity from units or prove that a conflict is impossible. Dependencies are treatment-ID references and do not resolve external prerequisites. Dates and status values are supplied metadata. The audit does not schedule work, allocate resources, change treatment states, or notify owners. Evidence references and claimed completion are not independently authenticated.
