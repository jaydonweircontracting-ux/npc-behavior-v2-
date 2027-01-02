# Phase 328 — Supplier Continuity Evidence Assurance: Performance Metrics, Trend Analysis, and Management Review Audit

## Purpose
Assess whether supplier-continuity assurance performance measures are defined, owned, sourced, compared with targets, and reviewed by management with traceable decisions and actions.

## Input contract
- `metrics[]`: `id`, `name`, `definition`, `owner`, `period`, `unit`, `value`, `target`, `thresholdDirection` (higher_is_better | lower_is_better | informational), `sourceRef`; optional `trend` (improving | stable | deteriorating | unknown).
- `managementReviews[]`: `id`, `period`, `reviewDate`, `chair`, `attendeesRef`, `performanceSummary`, `riskDiscussion`, `decisionRecordRef`, `metricIds[]`, `actions[]`. Each action includes `description`, `owner`, `dueDate`.

## Checks
1. Metric identity, definition, ownership, period, units, values, targets, direction, and source reference.
2. Numeric value/target fields and supported trend labels.
3. Management-review date, chair, attendance, performance/risk discussion, and decision-record references.
4. Traceability from reviews to defined metrics.
5. Recorded actions with accountable owners and due dates.

## Usage
```sh
node scripts/phase328-governance-supplier-continuity-evidence-assurance-performance-metrics-trend-analysis-management-review-audit.mjs --input performance-register.json
node scripts/phase328-governance-supplier-continuity-evidence-assurance-performance-metrics-trend-analysis-management-review-audit.mjs --input performance-register.json --output phase328-report.json
node scripts/phase328-governance-supplier-continuity-evidence-assurance-performance-metrics-trend-analysis-management-review-audit.mjs --self-test
```

## Exit codes
- `0`: PASS; `1`: REVIEW; `2`: BLOCKED or input/usage failure.

## Assurance boundary
This audit checks register completeness and traceability only. It does not independently validate metric source data, determine whether targets are appropriate, or substitute for management judgment. Read-only against input; optional output is the generated report.

## Execution record
Scripts/docs-only. Runtime tests, Muse review, Actions, Pages, and live application verification are NOT RUN unless separately evidenced.
