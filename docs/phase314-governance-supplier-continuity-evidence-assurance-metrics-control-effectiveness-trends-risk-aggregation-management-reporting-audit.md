# Phase 314 — Supplier Continuity Evidence Assurance Metrics, Control Effectiveness Trends, Risk Aggregation and Management Reporting Audit

## Purpose

Provide a deterministic, read-only audit of evidence-assurance metrics, periodic control assessments, residual-risk records and management-report traceability. The report calculates simple summaries from supplied observations; it does not infer assurance from missing data.

## Script

`scripts/phase314-governance-supplier-continuity-evidence-assurance-metrics-control-effectiveness-trends-risk-aggregation-management-reporting-audit.mjs`

## Input schema

One JSON object may contain these arrays:

- `metricDefinitions`: `id`, `name`, `unit`, `direction` (`higher`, `lower`, `boolean`), optional numeric `target`.
- `metricObservations`: `id`, `metricId`, `periodId`, numeric `value`, `measuredAt`, `sourceReference`.
- `reportingPeriods`: `id`, `startsAt`, `endsAt`, `status`; closed periods require `closedAt`.
- `controlAssessments`: `id`, `controlId`, `periodId`, `result` (`effective`, `partially_effective`, `ineffective`, `not_tested`), `assessor`, `assessedAt`, `evidenceReference`, `testPassed`; optional `riskId`.
- `riskRegister`: `id`, `owner`, `status`, `category`, `inherentScore`, `residualScore` (1–25), `treatment`, `reviewedAt`, optional `nextReviewAt`; closed risks require `closedAt` and `closureEvidenceReference`.
- `managementReports`: `id`, `periodId`, `preparedBy`, `preparedAt`, `audience`, `metricsSnapshotReference`, `riskSummaryReference`, `controlSummaryReference`, `status`; approved reports require `approvedBy` and `approvedAt`.

IDs must be unique within each register. Dates must be parseable. The evaluator accepts an explicit current-time value for overdue review checks.

## Checks and calculated summaries

1. Metric definition completeness, supported direction and numeric target.
2. Observation-to-metric and observation-to-period linkage, numeric values, timestamps and source references.
3. Reporting-period date order and closure metadata.
4. Control assessment period linkage, valid result, assessor, evidence and explicit passing test for controls labelled effective.
5. Risk ownership, status, category, score bounds, treatment, review dates and closure evidence.
6. Management-report period, preparer, audience, supporting summary references and approval metadata.
7. Duplicate metric observations within a period and unresolved control-to-risk links.
8. Metric latest value, first-to-last change and target attainment; control result counts and simple residual-risk score aggregation.

The calculated effective rate uses only assessments classified as effective, partially effective or ineffective; `not_tested` is excluded from the denominator. Risk score totals are arithmetic summaries, not calibrated enterprise risk measures.

## Usage

```sh
node scripts/phase314-governance-supplier-continuity-evidence-assurance-metrics-control-effectiveness-trends-risk-aggregation-management-reporting-audit.mjs --input register.json
node scripts/phase314-governance-supplier-continuity-evidence-assurance-metrics-control-effectiveness-trends-risk-aggregation-management-reporting-audit.mjs --input register.json --output phase314-report.json
node scripts/phase314-governance-supplier-continuity-evidence-assurance-metrics-control-effectiveness-trends-risk-aggregation-management-reporting-audit.mjs --self-test
```

## Output and exit codes

The report includes `schemaVersion`, `readOnly`, `mutated`, `status`, `issues` and a summary of register counts, metric trends, control assessment counts and residual-risk scores.

- `PASS`: no findings.
- `REVIEW`: warnings only.
- `BLOCKED`: one or more errors.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED. Invalid input or runtime errors may terminate with another non-zero process error.

## Assurance boundary

This audit summarizes the supplied records only. It does not establish that metric definitions are suitable, samples are representative, controls operate effectively, scores are calibrated, or management reports are complete for an organization. A missing register is treated as an empty array; PASS therefore does not prove population completeness. Arithmetic aggregation is descriptive and must not be represented as a validated risk model. Independent evidence sampling and management interpretation remain necessary. The script makes no network calls and does not modify source records.

## Execution record

A Git commit records source persistence only. Self-tests, external review, CI, deployment and operational control testing are separate activities and must be recorded independently.
