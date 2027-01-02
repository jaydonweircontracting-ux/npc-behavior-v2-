# Phase268 — Governance Business Continuity, Disaster Recovery and Resilience Testing Assurance Audit

## Purpose

Read-only assurance review of business continuity and disaster recovery plans, recovery objectives, backups, restoration tests, exercises, dependencies, recovery arrangements and corrective actions.

## Input

The JSON document must contain a top-level `plans` array. Each plan supports:

- `planId`, `service`, `owner`, `criticality`, `status`
- `objectives`: non-negative numeric `rtoHours` and `rpoHours`
- `dependencies`: assessed dependency list
- `backup`: `required` (optional; false suppresses backup checks), `evidence`, `lastVerifiedAt`, optional `maxAgeDays`
- `restoreTest`: `evidence`, `testedAt`, `outcome`, optional `actualRecoveryHours`, `actualDataLossHours`, `maxAgeDays`
- `exercise`: `evidence`, `lastExercisedAt`, `scenario`, optional `maxAgeDays`
- `alternateLocation`, `recoveryOwner`, `communicationPlan.evidence`
- Optional `correctiveActions` array with `actionId`, `owner`, `dueDate` and `status`

All dates use `YYYY-MM-DD`. Maximum-age checks are activated only when the corresponding non-negative integer `maxAgeDays` is provided.

## Run

```sh
node scripts/phase268-governance-business-continuity-disaster-recovery-audit.mjs --self-test
node scripts/phase268-governance-business-continuity-disaster-recovery-audit.mjs --input path/to/continuity-register.json
node scripts/phase268-governance-business-continuity-disaster-recovery-audit.mjs --input path/to/continuity-register.json --output path/to/continuity-audit.json
```

Input and output paths are confined to the repository root.

## Checks

- Missing/duplicate plan identifiers and incomplete service/owner/criticality scope.
- Missing RTO/RPO objectives and dependency register.
- Missing, invalid or stale backup verification evidence.
- Missing or failed restoration test evidence and stale restore tests.
- Recorded recovery duration or data-loss window exceeding stated objectives.
- Missing or stale disaster recovery exercise evidence.
- Incomplete alternate recovery location, recovery ownership or communications evidence.
- Corrective-action traceability gaps and overdue open actions.
- Unsupported plan lifecycle status.

Critical/high plans receive higher severity for selected missing or stale controls.

## Results and exit codes

The JSON report includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, status, counts and issue details.

- `PASS`: no findings.
- `REVIEW`: findings exist but none are high or critical.
- `BLOCKED`: at least one high or critical finding.
- Exit `0`: PASS or REVIEW; `1`: BLOCKED; `2`: invalid invocation, input or path.

## Assurance boundary

This evaluator reviews only the supplied register. It does not inspect backup systems, execute restore tests, validate recovery locations, prove that dependencies are complete, establish that RTO/RPO targets are business-approved, or demonstrate operational recoverability. Evidence references and actual test results must be independently validated with service, security, infrastructure and business-continuity owners. No backup, service, plan or corrective action is modified.
