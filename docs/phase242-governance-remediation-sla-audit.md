# Phase242 — Governance Remediation SLA, Priority-Based Scheduling and Escalation Timeliness Audit

## Purpose
Read-only audit of priority-derived remediation deadlines, ownership, acknowledgement timing, overdue work, and policy-triggered escalation.

## Input registers
Each JSON register requires `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.

- Remediations: `id`, `priority`, `createdAt`, `dueAt`, `ownerId`, `status`; optionally `acknowledgedAt`, `escalatedAt`, `escalationOwnerId`, `closedAt`.
- People: `id`, `active`.
- Policy rules: `prioritySlaHours` (priority-to-hours map), optional `acknowledgementSlaMinutes`, `requireAcknowledgement`, `escalationAfterHours`, and `dueToleranceMinutes`.

The expected deadline is creation time plus the configured priority SLA. Escalation is evaluated against its priority-specific elapsed-hours threshold.

## Run
```sh
node scripts/phase242-governance-remediation-sla-audit.mjs --self-test
node scripts/phase242-governance-remediation-sla-audit.mjs --remediations governance/phase242-remediations.json --people governance/phase242-people.json --policy governance/phase242-policy.json --now 2027-01-01T12:00:00Z --out reports/phase242-audit.json
```

Exit codes: 0 no blockers, 2 blocked audit, 1 input or execution error. Paths are restricted to the repository.

## Assurance boundary
Only supplied records are evaluated. The utility does not schedule work, notify or assign people, modify due dates, or send escalations. Confirm source-register authenticity and execute syntax checks, self-tests, independent review, and deployment separately.
