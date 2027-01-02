# Phase 384 — Sustainment Exception Trend and Systemic Control Improvement

## Purpose

Assess recurring sustainment-monitoring exceptions for systemic patterns and check whether corresponding control-improvement actions have accountable ownership, measurable targets, deadlines, and validation evidence.

## Input contract

The audit accepts a UTF-8 JSON object containing optional arrays and a trend window:

- `trendWindowDays`: positive integer; defaults to 90.
- `exceptions[]`: `id`, `category`, `controlId`, and `detectedAt`.
- `improvements[]`: `id`, `category`, `exceptionIds[]`, `controlId`, `owner`, `target`, `dueAt`, `status`, `validationEvidenceRef`, `validatedBy`, `validatedAt`, `recurrenceReduced`, `effectiveness`, `baselineRecurrence`, and `observedRecurrence`.

Dates must be parseable date strings. The exported `evaluate(input, nowValue)` function accepts an injectable clock for deterministic evaluation.

## Checks

1. Exception and improvement identifiers are present and unique.
2. Exception timestamps, normalized cause categories, and control links are recorded.
3. Improvement records link to source exceptions and the affected control.
4. Improvement ownership, measurable targets, and due dates are present.
5. Overdue incomplete improvements are flagged.
6. Completed improvements require validation evidence, validator identity, and a validation date.
7. Recurrence increases or unproven reduction are surfaced.
8. Repeated categories and repeated control failures in the trend window are identified.
9. Repeated patterns without a corresponding improvement record are surfaced.

A repeated pattern is defined here as at least two exceptions sharing the same normalized category or control identifier within the selected window. This is a screening threshold, not proof of a systemic cause.

## Status and exit codes

- `PASS`: no metadata findings (exit 0).
- `REVIEW`: review-level findings exist (exit 1).
- `BLOCKED`: one or more blocker findings exist (exit 2).

## Usage

```sh
node scripts/phase384-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-sustainment-exception-trend-and-systemic-control-improvement-audit.mjs --input register.json
node scripts/phase384-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-sustainment-exception-trend-and-systemic-control-improvement-audit.mjs --input register.json --output report.json
node scripts/phase384-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-sustainment-exception-trend-and-systemic-control-improvement-audit.mjs --self-test
```

## Limitations

The audit groups supplied labels and timestamps; inconsistent category naming can conceal patterns. It does not infer causality, inspect source evidence, independently verify control operation, or prove that corrective actions reduced recurrence. A completed action or a `PASS` status is not an assurance conclusion. Use consistent taxonomy, evidence sampling, and independent control testing alongside this report.
