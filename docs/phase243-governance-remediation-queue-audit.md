# Phase243 — Governance Remediation Queue Fairness, Capacity and Scheduling Conflict Audit

## Purpose
Read-only audit of remediation queue integrity, owner capacity, priority ordering, starvation age, schedule overlaps, and deadline feasibility.

## Input registers
Each register requires `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.

- Queue: `id`, `ownerId`, positive integer `position`, positive `effortUnits`, positive `priorityRank`, `createdAt`, `scheduledAt`, `dueAt`, `status`; optional `durationHours`.
- Capacity: `ownerId`, non-negative `units`.
- Policy rules: optional `enforcePriorityOrder`, `maximumQueueAgeHours`.

Capacity compares the total effort units of active assigned work with each owner's declared capacity. Schedule-overlap checks use scheduled start plus optional duration. Queue age applies to items still queued.

## Run
```sh
node scripts/phase243-governance-remediation-queue-audit.mjs --self-test
node scripts/phase243-governance-remediation-queue-audit.mjs --queue governance/phase243-queue.json --capacity governance/phase243-capacity.json --policy governance/phase243-policy.json --now 2027-01-01T12:00:00Z --out reports/phase243-audit.json
```

Exit codes: 0 no blockers, 2 blocked audit, 1 input or execution error. Paths are restricted to the repository.

## Assurance boundary
The audit evaluates supplied records and does not assign work, change schedules, reserve capacity, or reprioritize the queue. Confirm source-register integrity and run syntax checks, self-tests, independent review, and deployment separately.
