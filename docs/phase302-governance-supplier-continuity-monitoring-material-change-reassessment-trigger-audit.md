# Phase 302 — Supplier Continuity Monitoring, Material Change and Reassessment Trigger Audit

## Purpose
Read-only review of supplier continuity monitoring records, material-change detection, notifications, reassessment traceability, risk-rating changes, and overdue reassessment escalation.

## Input
JSON register with `suppliers`, `materialChanges`, and `reassessments` arrays.

Material-change records support:
- `id`, `supplierId`, `category`, `description`, `detectedAt`, `detectedBy`
- `materiality`, `impactAssessment`, optional `notifiedAt`, `reassessmentId`, `riskRatingAfter`
- `evidence` entries with `uri` or `reference`

Reassessment records support:
- `id`, `supplierId`, `triggeredAt`, `triggerType`, `owner`, `outcome`
- Optional `completedAt`, `dueAt`, plus `riskRatingBefore`, `riskRatingAfter`, `decision`, `decisionRationale`, and evidence references.

## Checks
1. Stable unique identifiers and supplier linkage.
2. Material-change category, description, detection timestamp, detector, materiality, impact assessment, and supporting evidence.
3. Notification timestamp validity and chronology; material-change notification evidence.
4. Traceability from material changes to reassessments and post-change risk ratings.
5. Reassessment trigger, accountable owner, due/completion dates, decision, rationale, and evidence.
6. Overdue reassessments without completion evidence.
7. Before/after risk-rating documentation.

The audit does not define what is material; it evaluates the classification supplied by the register. Missing links and invalid required timestamps are BLOCKED; missing supporting records and overdue reassessments are REVIEW.

## Usage
```sh
node scripts/phase302-governance-supplier-continuity-monitoring-material-change-reassessment-trigger-audit.mjs --self-test
node scripts/phase302-governance-supplier-continuity-monitoring-material-change-reassessment-trigger-audit.mjs --input ./supplier-monitoring-register.json
node scripts/phase302-governance-supplier-continuity-monitoring-material-change-reassessment-trigger-audit.mjs --input ./supplier-monitoring-register.json --output ./phase302-report.json
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED

## Assurance boundary
Local structural and timestamp checks only. No supplier systems are queried, no materiality judgment is independently made, and no risk-rating methodology is imposed. A PASS is limited to the supplied evidence and must not be represented as proof that monitoring is operationally effective.
