# Phase304 — Supplier Continuity Performance Metrics, Service-Level Breach Trends and Assurance Reporting Audit

## Purpose
Provide a local, read-only quality review of supplier continuity performance metrics, service-level breaches, assurance reports, and management review records. This is an evidence-completeness audit, not a certification or legal-compliance determination.

## Inputs
A UTF-8 JSON register with optional arrays:
- `metrics`: `id`, `name`, `definition`, `owner`, `unit`, `target`, `periodicity`, `source`, `periodStart`, `periodEnd`, `actual`, `resultStatus`, `varianceExplanation`.
- `breaches`: `id`, `supplierId`, `serviceLevelId`, `detectedAt`, `impact`, `rootCause`, `owner`, `status`, `nextReviewAt`, `recurrence`, `recurrenceAnalysis`, `closureEvidence`.
- `reports`: `id`, `period`, `issuedAt`, `preparedBy`, `reviewedBy`, `evidenceRef`, `trendAnalysis`, `limitations`.
- `managementReviews`: `reportId`, `reviewedAt`, `decision`, `chairOrApprover`, `actionRequired`, `actionOwner`, `dueAt`.

Dates should be parseable ISO-8601 strings. Metric result status values: `met`, `missed`, `not-applicable`, or `under-review`. Breach status is recorded as supplied; open work should use `open` or `in-progress`, and closed work should use `closed`.

## Checks
- Metric identity, definition, ownership, units, targets, cadence, evidence source, period validity, actual result, and missed-target explanation.
- Breach identity and supplier/SLA linkage, detection, impact, root cause, ownership, status, next review, recurrence analysis, and closure evidence.
- Report period, date, preparer/reviewer accountability, evidence reference, trend analysis, and disclosure of data limitations.
- Management-review linkage, date, decision, approver, and ownership/deadline for required actions.

## Run
```sh
node scripts/phase304-governance-supplier-continuity-performance-metrics-service-level-breach-trends-assurance-reporting-audit.mjs --input register.json
node scripts/phase304-governance-supplier-continuity-performance-metrics-service-level-breach-trends-assurance-reporting-audit.mjs --input register.json --output report.json
node scripts/phase304-governance-supplier-continuity-performance-metrics-service-level-breach-trends-assurance-reporting-audit.mjs --self-test
```

## Output and exit codes
Output contains `schemaVersion`, `readOnly`, `mutated`, `status`, `issues`, and count summary. Status is `BLOCKED` when high-severity gaps exist, `REVIEW` when only medium/low gaps exist, otherwise `PASS`. Exit code 0 means PASS, 1 means review/blocking findings, and 2 means invalid invocation.

## Assurance boundary
The script inspects only the supplied snapshot. It does not connect to supplier systems, validate source authenticity, calculate contractual entitlements, infer compliance, or modify source records. Human review remains necessary for materiality, interpretation, and remediation.
