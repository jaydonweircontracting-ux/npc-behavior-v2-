# Phase258 — Governance Release Rollback Readiness and Recovery Assurance Audit

## Purpose
Read-only audit of rollback plans, dependency availability, recovery targets, rollback drills and actual recovery-event evidence.

## Version 1 register
Root requires `schemaVersion: 1` and:
- `releases[]`: unique `id`, `status`.
- `rollbackPlans[]`: unique `id`, `releaseId`, `owner`, `triggerCriteria`, `procedureReference`, `targetRecoveryPoint`, `communicationPlan`, UTC `lastReviewedAt`, positive `maxRecoveryMinutes`, `readiness` (`ready`, `needs_review`, `not_ready`), and `validatedBy` when ready.
- `dependencies[]`: unique `id`, `rollbackPlanId`, `dependency`, `version`, `availabilityEvidence`, boolean `available`, UTC `checkedAt`.
- `drills[]`: unique `id`, `rollbackPlanId`, UTC `executedAt`, `environment`, `operator`, `evidenceReference`, non-negative `observedRecoveryMinutes`, `result` (`pass`, `fail`, `inconclusive`).
- `recoveryEvents[]`: unique `id`, `releaseId`, `rollbackPlanId`, UTC `startedAt` and `completedAt`, `initiatedBy`, `outcome` (`successful`, `failed`, `partial`), `evidenceReference`, non-negative `observedRecoveryMinutes`.

## Checks
- Release-to-plan linkage and complete rollback procedure metadata.
- Recovery target and plan review timestamp.
- Dependency identity, version, availability evidence and check chronology.
- Drill traceability and observed recovery time against the plan's maximum.
- Ready plans require dependency checks and at least one passing drill.
- Failed drills conflict with a ready plan until a successful retest is recorded.
- Actual recovery events require valid chronology, ownership, outcome and evidence; target overruns block.

## CLI
```sh
node scripts/phase258-governance-rollback-recovery-audit.mjs --input <register.json> [--output <report.json>]
node scripts/phase258-governance-rollback-recovery-audit.mjs --self-test
```
Exit codes: 0 PASS, 1 BLOCKED, 2 invalid invocation, path or JSON.

## Assurance boundary
The evaluator inspects supplied JSON only. It does not run rollback procedures, test backups, contact operators, measure live recovery objectives, or validate runbook contents. PASS is structural evidence only and is not a production recovery certification.
