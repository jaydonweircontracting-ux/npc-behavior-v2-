# Phase 399 — Sustainment Exception Trend and Systemic Control Improvement

## Purpose

Provide a deterministic, read-only review of sustainment exceptions across review periods and trace repeated control/root-cause patterns to systemic improvement actions. The audit helps expose recurrence, missing ownership, overdue actions, weak validation records, and unmet improvement targets.

This is a metadata audit. It does not inspect evidence contents, prove root-cause accuracy, establish causal relationships, or verify that an operational control is effective.

## Files

- `scripts/phase399-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-sustainment-exception-trend-and-systemic-control-improvement-audit.mjs`

## Input

JSON object fields:

- `reviewPeriods[]`: `id`, `reviewedAt` (ISO date), optional `label`.
- `exceptions[]`: `id`, `controlId`, `rootCause`, `reviewPeriodId`, `detectedAt`, optional `status` and `severity`.
- `improvementActions[]`: `id`, `controlId`, `rootCause`, `owner`, `status`, `dueAt`, optional `completedAt`, `validatedAt`, and `validationEvidence[]` reference strings.
- `targets`: object keyed by `controlId::rootCause`; each value defines non-negative `maxExceptions`.
- Optional `recurrencePeriods` (default 2), `maxReviewAgeDays` (default 120), and `actionOverdueGraceDays` (default 0).

Dates are parsed as timestamps. Review-period order is chronological, with IDs as deterministic tie-breakers. Recurrence is counted when a control/root-cause pair appears in at least the configured number of known review periods.

## Checks

1. Duplicate exception, review-period, and improvement-action IDs.
2. Missing or invalid exception dates, control links, root causes, and review-period links.
3. Unknown review-period references, future dates, and stale review periods.
4. Repeated exceptions grouped by exact control ID and root-cause label across distinct review periods.
5. Systemic improvement action coverage for recurring causes.
6. Improvement action ownership, due dates, overdue state, closure validation date, and validation evidence references.
7. Configured maximum-exception targets compared with observed exception records.

## Output and status

The JSON report includes `schemaVersion`, `phase`, audit name, read-only flags, evaluation time, status, issue list, summary counts, recurrence groups, action coverage, action status, and target comparisons.

- `PASS`: no issues were detected by these metadata checks.
- `REVIEW`: one or more review findings require human assessment.
- `BLOCKED`: duplicate identifiers produced blocker findings.

Exit codes: 0 for PASS, 1 for REVIEW, 2 for BLOCKED or invalid invocation.

## Usage

```sh
node scripts/phase399-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-sustainment-exception-trend-and-systemic-control-improvement-audit.mjs --input register.json
node scripts/phase399-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-sustainment-exception-trend-and-systemic-control-improvement-audit.mjs --input register.json --output report.json
node scripts/phase399-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-sustainment-exception-trend-and-systemic-control-improvement-audit.mjs --self-test
```

## Limitations and interpretation

- Root-cause and control identifiers are compared as exact labels; spelling variants split groups.
- A recurrence count is descriptive, not a statistical trend or proof of causation.
- The target comparison counts exception records in the supplied register, not a normalized rate or exposure-adjusted measure.
- An evidence reference is not evidence-content verification.
- Owner, completion, validation, and status fields are assertions supplied by the register.
- No records are changed and no workflow, notification, escalation, or remediation is executed.
- The self-test is included but is not considered run unless separately executed and reported.
