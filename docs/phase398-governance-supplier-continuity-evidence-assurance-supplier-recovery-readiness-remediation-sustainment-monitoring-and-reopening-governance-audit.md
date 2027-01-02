# Phase 398 — Remediation Sustainment Monitoring and Reopening Governance

## Purpose
A deterministic, read-only audit of post-closure monitoring arrangements. It checks sustainment ownership, review cadence, evidence freshness, monitoring outcomes, reopening triggers and supplemental remediation records.

## Usage
`node <script> --input register.json [--output report.json]`
`node <script> --self-test`

The exported `evaluate(input, nowValue)` accepts an injected clock. The CLI clock can be overridden with `AUDIT_NOW`.

## Input model
Root arrays:
- `controls`: `id`, `status`, `owner`, `lastValidatedAt`, `nextReviewAt`, `monitoringEvidenceReference`; optional `evidenceFreshnessDays`.
- `reviews`: `id`, `controlId`, `reviewedAt`, `reviewer`, `evidenceReference`, `outcome`.
- `events`: `id`, `controlId`, `occurredAt`, `trigger`, optional `reopeningId`. Recognized reopening triggers are `threshold_breach`, `recurrence`, `material_change`, and `ineffective_review`.
- `actions`: `id`, `controlId`, `owner`, `plan`, `dueAt`, `status`.

## Checks
1. Duplicate control, review and supplemental-action identifiers.
2. Sustainment owner, last validation, next review and monitoring evidence.
3. Configured evidence freshness limit and overdue review detection.
4. Review linkage, date, reviewer and evidence reference.
5. Threshold breach/deterioration and ineffective review reopening status.
6. Event linkage, occurrence date and explicit reopening record reference.
7. Supplemental remediation linkage, owner, plan, due date and overdue status.

## Status and exit codes
- `PASS`: no programmed metadata issue.
- `REVIEW`: incomplete or unlinked governance metadata.
- `BLOCKED`: overdue sustainment review, stale evidence beyond configured limit, threshold breach/deterioration, ineffective control not reopened, unrecorded reopening trigger, status mismatch, or overdue supplemental action.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED or invalid invocation.

## Interpretation limits
The audit does not inspect evidence contents, independently validate monitoring thresholds, prove control effectiveness, or execute reopening workflows. Freshness is measured from `lastValidatedAt` against the caller-supplied day limit; it is not a cryptographic evidence-age check. Reopening identifiers and statuses are metadata assertions only. PASS means only that supplied records satisfy these programmed checks.

## Safety and verification
The evaluator is read-only and makes no network calls. It writes a report only when an output path is explicitly supplied. Runtime/game files are outside scope. Included self-tests are **NOT RUN** unless executed in the current cycle. Commit and fetch-back confirmation do not imply Actions, Pages deployment or operational validation.
