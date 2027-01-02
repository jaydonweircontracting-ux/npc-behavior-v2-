# Phase 380 — Dispute Trend Root-Cause Analysis and Preventive Governance Actions

## Purpose
Analyze recurring dispute categories and coded root causes over a configurable rolling window, then assess whether preventive actions are linked, owned, and tracked. This is a read-only register-quality and governance audit, not a causal investigation.

## Input
JSON object containing:
- `disputes`: records with `id`, `category`, `rootCause`, `openedAt`, and optionally `resolvedAt`.
- `preventiveActions`: records with `id`, `rootCause`, `owner`, `status`, `dueAt`, and `closedAt`.
- `policy.trendWindowDays`: optional positive calendar-day window; defaults to 365.

## Checks
- Missing identifiers, dates, categories, and root-cause classifications.
- Frequency of category/root-cause combinations in the rolling window.
- Recurring causes without any linked preventive action.
- Preventive-action ownership, overdue status, and closure-date completeness.
- Action counts by root-cause label.

A repeated text label is a grouping aid only. It does not establish that cases share a true causal mechanism. Action links are matched by exact normalized root-cause text; aliases and taxonomies must be harmonized upstream.

## Status
- `PASS`: no configured metadata checks raised findings.
- `REVIEW`: quality gaps, overdue actions, or recurring causes without action links exist.
- `BLOCKED`: structural blockers such as missing/duplicate action IDs or invalid required opening dates exist.

## Usage
```sh
node scripts/phase380-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-dispute-trend-root-cause-analysis-and-preventive-governance-actions-audit.mjs --input dispute-register.json
node scripts/phase380-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-dispute-trend-root-cause-analysis-and-preventive-governance-actions-audit.mjs --input dispute-register.json --output phase380-report.json
node scripts/phase380-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-dispute-trend-root-cause-analysis-and-preventive-governance-actions-audit.mjs --self-test
```
Exit code 0 means PASS/REVIEW or successful self-test; 2 means BLOCKED or invalid CLI usage. The exported `evaluate(input, nowValue)` accepts an injected clock for deterministic evaluation.

## Limitations
The script does not inspect source evidence, prove root causes, assess legal merits, determine whether an action is effective, or verify that recurrence has actually been prevented. It does not mutate source data. Use timezone-qualified ISO 8601 timestamps and a controlled root-cause taxonomy for comparable reporting. Trend counts are descriptive and sensitive to classification quality and the selected time window.
