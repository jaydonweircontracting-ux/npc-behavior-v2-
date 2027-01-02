# Phase290 — Governance Supplier Performance, SLA Compliance and Service-Level Breach Assurance Audit

## Purpose
Read-only assessment of supplier service-level commitments, measurement records, breach classification, notification evidence, and recurring-breach review.

## Input
JSON object with an `slaRecords` array. Required fields per record: `id`, `supplier`, `service`, `metric`, `target`, `unit`, `measurementWindow`, `actual`, `measuredAt`, `evidenceReference`, and `owner`. Optional fields: `direction` (`minimum` by default or `maximum`), `periodStart`, `periodEnd`, `compliant`, `breach`, `breachSeverity`, `notifiedAt`, `notificationRequired`, `notificationCompliant`, `repeatedBreach`, and `trendReviewReference`.

## Checks
- Required SLA ownership, metric, target, unit, window, and evidence reference.
- Unique IDs and valid numeric measurement values.
- Measurement date and period validity.
- Numeric target comparison using minimum/maximum direction, unless `compliant` is explicitly supplied.
- Explicit breach severity and notification evidence.
- Required notification compliance and repeated-breach trend review.

## Usage
```sh
node scripts/phase290-governance-supplier-performance-sla-compliance-breach-assurance-audit.mjs --input sla-register.json
node scripts/phase290-governance-supplier-performance-sla-compliance-breach-assurance-audit.mjs --input sla-register.json --output sla-audit.json
node scripts/phase290-governance-supplier-performance-sla-compliance-breach-assurance-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation/input errors.

## Assurance boundary
The audit evaluates supplied records and numeric comparisons only. It does not validate contract clauses, source telemetry, calculation methodology, exclusions, measurement-system integrity, or whether a breach is legally actionable. Those require contract and source-evidence review.
