# Phase 376 — Supplier Recovery Readiness Management Reporting, Trend Analysis, and Governance Review

## Purpose

Audit the completeness and basic consistency of supplier recovery readiness management reports, periodic metric snapshots, governance review records, and resulting actions. This is a read-only metadata check intended to make reporting gaps and overdue governance actions visible.

## Input contract

Provide a UTF-8 JSON object. The following arrays are optional but their absence generates review findings:

- `managementReports`: `id`, `periodStart`, `periodEnd`, `preparedBy`, `issuedAt`, `audience`, `status`, `contentRef`; final reports should include `approvalRecordRef`.
- `metricSnapshots`: `metric`, `period`, `observedAt`, numeric `value`, `unit`, `sourceRef`; optional `warningThreshold`, `criticalThreshold`, and `direction` (use `lower-is-worse` where lower values indicate deterioration).
- `governanceReviews`: `reviewedAt`, `reviewer`, `forum`, `decision`, `minutesRef`, `reportId`.
- `governanceActions`: `id`, `sourceReviewRef`, `description`, `owner`, `dueAt`, `status`; closed actions should include `closureEvidenceRef`.

Dates must be ISO-8601 strings. Each metric should have one snapshot per period. Use consistent units and threshold semantics across periods.

## Audit checks

1. Report period chronology, issue date, required metadata, and approval reference for final reports.
2. Metric observation validity, numeric values, duplicate metric-period pairs, supplied threshold breaches, and a concise per-metric range/latest-period summary.
3. Governance review completeness, date validity, and linkage to a report in the supplied register.
4. Governance action ownership, due dates, overdue open actions, and closure evidence references.
5. Presence of reporting, metric, and governance review records.

## Status and exit codes

- `PASS`: no metadata issues detected.
- `REVIEW`: one or more completeness or governance follow-up findings.
- `BLOCKED`: one or more blocker findings, such as invalid chronology, threshold breach at critical level, duplicate metric-period record, or overdue governance action.

CLI exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for usage errors. Reports include `readOnly: true`, `mutated: false`, issue paths/codes, counts, and metric trend summaries.

## Usage

```sh
node scripts/phase376-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-management-reporting-trend-analysis-and-governance-review-audit.mjs --input register.json
node scripts/phase376-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-management-reporting-trend-analysis-and-governance-review-audit.mjs --input register.json --output report.json
node scripts/phase376-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-management-reporting-trend-analysis-and-governance-review-audit.mjs --self-test
```

## Limitations

This script does not calculate operational recovery performance from raw telemetry, verify source references or report attachments, authenticate report authors or approvers, confirm metric definitions or unit consistency, determine whether thresholds are appropriate, or establish that a governance meeting occurred. Trend summaries are descriptive extrema and latest-period values, not statistical forecasts or proof of improving/worsening resilience. A PASS is limited to supplied metadata and must not be treated as supplier certification, control assurance, or operational readiness approval.
