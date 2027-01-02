# Phase 406 — Corrective Action Effectiveness and Incident Recurrence Audit

## Purpose
A deterministic, read-only audit of whether closed corrective actions have subsequent effectiveness reviews, whether those reviews identify ineffective or partial outcomes, and whether incidents recur under a shared root-cause key. It does not change incident/action records or infer root causes.

## Input
UTF-8 JSON object:
- `incidents`: records with `id`, `status`, `openedAt`, optional `rootCauseKey` and optional boolean `reopened`.
- `correctiveActions`: records with `id`, `incidentId`, `owner`, `status`, and for closed/complete actions `completedAt` and `closureEvidenceRef`.
- `effectivenessReviews`: records with `id`, `actionId`, `reviewer`, `dueAt`, optional `completedAt`, `outcome`, and `evidenceRef`.
- `evidence`: records with `id`, `reference`, `capturedAt`.

Dates should be ISO-8601. The evaluator accepts an explicit clock for deterministic use; CLI execution uses 2027-01-02T00:00:00Z.

## Checks
1. Missing/duplicate IDs and dangling action-to-incident or review-to-action references.
2. Missing action owner, invalid completion metadata and missing/unregistered closure evidence.
3. Closed actions without a completed effectiveness review.
4. Overdue effectiveness reviews, missing reviewer/outcome/evidence, future completion dates and unregistered evidence.
5. Reviews reporting ineffective or partially effective corrective actions.
6. Reopened incidents and repeated incidents sharing a supplied root-cause key.
7. Recurrent root causes without a prior closed corrective action to reassess.
8. Evidence reference duplication and invalid/future capture dates.

## Report and exit codes
The report contains audit identity, read-only/mutation flags, evaluation time, status, issue list, summary, per-action effectiveness status and root-cause recurrence groups.
- `PASS`: no metadata issues found.
- `REVIEW`: review-level issues exist.
- `BLOCKED`: identity or referential-integrity blockers exist.
- Exit `0`: PASS; `1`: REVIEW; `2`: BLOCKED or invalid invocation.

## Usage
```sh
node scripts/phase406-corrective-action-effectiveness-and-incident-recurrence-audit.mjs --self-test
node scripts/phase406-corrective-action-effectiveness-and-incident-recurrence-audit.mjs --input register.json
node scripts/phase406-corrective-action-effectiveness-and-incident-recurrence-audit.mjs --input register.json --output report.json
```

## Limitations
A shared root-cause key is a supplied classification, not an independently discovered causal relationship. Recurrence findings are prompts for human investigation. An effectiveness review and evidence reference do not prove the control worked in practice. The audit does not define appropriate review intervals, statistical recurrence thresholds, severity weighting, or causal inference.
