# Phase 359 — Supplier Performance Monitoring and Corrective Action Audit

## Purpose

Provide a deterministic, read-only audit of supplier performance registers, service reviews, incidents, and corrective-action metadata. The audit highlights incomplete monitoring arrangements, missed service targets, unresolved supplier references, overdue actions, and unverified closure.

## Inputs

JSON object fields:

- `suppliers[]`: `id`, `owner`, `criticality`, `monitoringPlanRef`.
- `performanceMetrics[]`: `id`, `supplierId`, `name`, `target`, `measurementFrequency`, `measuredAt`, `targetMet`, optional `correctiveActionId`, `breachIncidentId`.
- `serviceReviews[]`: `supplierId`, `heldAt`, `outcome`, `minutesRef`.
- `correctiveActions[]`: `id`, `supplierId`, `owner`, `rootCause`, `remediation`, `dueAt`, `status`, and for closed actions `effectivenessEvidenceRef`, `effectivenessCheckedAt`.
- `serviceIncidents[]`: `supplierId`, optional `repeat`, `trendReviewRef`.

## Checks

1. Supplier identity, accountable owner, and monitoring-plan reference for critical suppliers.
2. Metric identity, supplier linkage, definition, target, frequency, and measurement timestamp.
3. Missed-target linkage to corrective action and, where available, a breach/incident record.
4. Corrective-action ownership, root cause, remediation, due date, overdue state, and closure effectiveness evidence.
5. Service-review supplier linkage, date, outcome, and minutes reference.
6. Repeat-incident trend-review reference.

## Status and exit codes

- `PASS`: no metadata issues detected (exit 0).
- `REVIEW`: review-level gaps exist, with no blockers (exit 1).
- `BLOCKED`: one or more blocking gaps exist (exit 2).
- Invalid invocation or unreadable JSON: exit 2.

## Usage

```sh
node scripts/phase359-governance-supplier-continuity-evidence-assurance-supplier-performance-monitoring-and-corrective-action-audit.mjs --input supplier-register.json
node scripts/phase359-governance-supplier-continuity-evidence-assurance-supplier-performance-monitoring-and-corrective-action-audit.mjs --input supplier-register.json --output supplier-audit.json
node scripts/phase359-governance-supplier-continuity-evidence-assurance-supplier-performance-monitoring-and-corrective-action-audit.mjs --self-test
```

## Limitations

This tool evaluates supplied register metadata only. It does not contact suppliers, measure actual service availability, verify SLA calculations, inspect contract terms, validate evidence references, establish root-cause correctness, or prove corrective actions effective. A reference string is not proof that its referenced evidence exists or is authentic. Run in a controlled environment and independently verify material findings.
