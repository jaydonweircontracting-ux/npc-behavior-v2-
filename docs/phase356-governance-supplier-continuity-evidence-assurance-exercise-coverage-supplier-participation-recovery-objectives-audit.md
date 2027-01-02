# Phase 356 — Supplier Continuity Evidence Assurance: Exercise Coverage, Supplier Participation, and Recovery Objectives

## Purpose

Audit whether continuity exercises cover critical suppliers and documented risks, include required supplier participation, and test approved recovery time and recovery point objectives (RTO/RPO). The script checks register metadata and declared measurements; it does not contact suppliers, execute recovery tests, or independently validate evidence.

## Input schema

Provide a JSON object with optional arrays:

- `criticalSuppliers[]`: `id`, `name`, `criticality`, `businessService`, `owner`, `critical`, `continuityPlanRef`, `lastReviewedAt`.
- `continuityRisks[]`: `id`, `supplierId`, `description`, `impact`, `scenario`, `riskOwner`.
- `recoveryObjectives[]`: `id`, `supplierId`, `rtoMinutes`, `rpoMinutes`, `approvedBy`, `approvalRef`, `measurementMethod`, `lastValidatedAt`.
- `coverageExercises[]`: `id`, `scenario`, `conductedAt`, `riskId`, `supplierId`, `objectiveId`, `scope`, `result`, `measuredRtoMinutes`, `measuredRpoMinutes`, `objectiveRtoMinutes`, `objectiveRpoMinutes`, `evidenceRef`.
- `supplierParticipation[]`: `id`, `exerciseId`, `supplierId`, `participationType`, `representative`, `evidenceRef`, `required`, `participated`.

Use stable identifiers, ISO-8601 dates and references to controlled supplier, risk, approval, exercise and attendance evidence.

## Checks

1. Critical supplier inventory completeness, service ownership, continuity-plan linkage and review freshness.
2. Continuity risks linked to known suppliers, impact statements, scenarios and accountable owners.
3. RTO/RPO values are non-negative and supported by approval and validation metadata.
4. Exercises link a supplier, continuity risk and approved recovery objective.
5. Exercise outcomes include scope, evidence and optional measured RTO/RPO values.
6. When comparison values are supplied, measured recovery exceeding the objective is a blocker.
7. Required supplier participation is recorded and evidenced; missing participation is a blocker.

The generic stale-review screening threshold is 366 days. Adapt it to supplier criticality, contractual terms and policy.

## Run

```sh
node scripts/phase356-governance-supplier-continuity-evidence-assurance-exercise-coverage-supplier-participation-recovery-objectives-audit.mjs --input register.json
node scripts/phase356-governance-supplier-continuity-evidence-assurance-exercise-coverage-supplier-participation-recovery-objectives-audit.mjs --input register.json --output report.json
node scripts/phase356-governance-supplier-continuity-evidence-assurance-exercise-coverage-supplier-participation-recovery-objectives-audit.mjs --self-test
```

## Status and exit codes

- `PASS`: no findings from implemented metadata checks.
- `REVIEW`: incomplete supplier, risk, objective or exercise evidence metadata.
- `BLOCKED`: blockers such as missing critical supplier plans, unresolved links, unapproved objectives, missed recovery objectives or absent required supplier participation.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED.

## Limitations

This is not a certification or assurance opinion. A register entry or reference does not prove that a supplier participated, recovery was achieved, data was intact, or measured results are accurate. Independently inspect evidence and confirm measurement methods. Define RTO/RPO and exercise cadence from business impact analysis, supplier contracts, regulatory obligations and approved risk appetite. Missing comparison values are not interpreted as successful objective attainment.
