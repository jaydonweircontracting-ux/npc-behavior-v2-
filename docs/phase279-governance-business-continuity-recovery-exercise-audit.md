# Phase279 — Governance Business Continuity, Recovery Objectives and Exercise Assurance Audit

## Purpose

Read-only review of a supplied business-continuity register. It checks critical-service ownership and recovery plans, approved recovery time and point objectives, measured recovery outcomes, exercise evidence, critical dependencies, single points of failure, and corrective-action closure.

The script does not execute failover, restore systems, contact providers, or modify production services.

## Run

```sh
node scripts/phase279-governance-business-continuity-recovery-exercise-audit.mjs --self-test
node scripts/phase279-governance-business-continuity-recovery-exercise-audit.mjs --input <register.json>
node scripts/phase279-governance-business-continuity-recovery-exercise-audit.mjs --input <register.json> --output <report.json>
```

Paths must remain within the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage/path/parse error.

## Register structure

- `services[]`: `id`, `owner`, `criticality`, `recoveryPlanRef`, `businessImpactAssessmentRef`
- `continuityObjectives[]`: `id`, `serviceId`, `rtoMinutes`, `rpoMinutes`, `approver`, `approvedAt`, optional `measuredRtoMinutes`, `measuredRpoMinutes`
- `exercises[]`: `id`, `serviceId`, `completedAt`, `scenario`, `outcome`, `criticalService`, `evidenceRef`, `findingsRef`
- `dependencies[]`: `id`, `serviceId`, `dependencyName`, `critical`, `contingencyRef`, `singlePointOfFailure`, `riskAccepted`
- `correctiveActions[]`: `id`, `owner`, `status`, `dueAt`, `effectivenessEvidenceRef`

Evidence references are identifiers only; their contents are not fetched or authenticated.

## Checks

The audit flags missing/duplicate service and objective identifiers, missing service ownership/criticality, critical services without recovery plans or impact assessments, objectives with invalid RTO/RPO or missing approval, measured RTO/RPO breaches, exercises with missing scope/date/evidence, failed critical-service exercises, incomplete critical dependency contingencies, unaccepted single points of failure, and overdue or ineffectively closed corrective actions.

Critical or high findings produce BLOCKED. Medium findings are reported but do not independently block the result.

## Output and assurance boundary

Output includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation timestamp, record counts, severity counts, and stable issue codes. PASS means only that the supplied register passed these programmed checks. It does not prove recovery capability, validate stated RTO/RPO against business needs, or demonstrate live service resilience.

The self-test includes clean and negative fixtures and must be run separately before reporting test success. No production systems, game runtime files, or deployment configuration are modified.
