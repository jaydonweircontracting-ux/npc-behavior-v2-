# Phase 394 — Risk Scenario Assumption Validation and Stress-Test Governance

## Purpose
A deterministic, read-only metadata audit for scenario assumption provenance, source quality and recency, approval, sensitivity ranges, independent challenge, version history, and revalidation governance.

## Usage
`node <script> --input register.json [--output report.json]`
`node <script> --self-test`

The exported `evaluate(input, nowValue)` supports an injected clock. The CLI clock may be set with `AUDIT_NOW`.

## Input model
Root property `scenarios` is an array. Each scenario may include:
- `id`, `owner`, `approver`, `approvedAt`, `rationale`, `version`
- `assumptions`: records with `id`, `statement`, `sourceReference`, `sourceOwner`, `observedAt`, `qualityRating`, optional `confidence` (0–1) and optional non-negative `precision`
- `sensitivityRanges`: records with `id`, finite `minimum` and `maximum`, `unit`, and `basis`
- `independentReviews`: records with `reviewer`, `reviewedAt`, and `challengeOutcome`
- `changes`: records with `id`, `description`, `changedAt`, optional boolean `material`, and reapproval/revalidation references
- `nextRevalidationAt`

## Checks
1. Scenario identity, ownership, approval authority/date, rationale, and version.
2. Assumption statement, source reference/owner, observation date, source-quality rating, and optional confidence/precision bounds.
3. Sensitivity range ordering, finite bounds, unit, and rationale/basis.
4. Independent reviewer identity, date, challenge outcome, and reviewer/owner separation.
5. Scenario change descriptions and dates.
6. Reapproval and revalidation references for material changes.
7. Next revalidation date and overdue status.

## Status
- `PASS`: no programmed metadata or governance issue detected.
- `REVIEW`: incomplete or questionable records require human review.
- `BLOCKED`: duplicate scenario/assumption IDs, self-review, unapproved material change, or overdue revalidation detected.
- CLI exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED or invalid invocation.

## Interpretation limits
Source references and quality labels are metadata; the audit does not retrieve or authenticate source material, judge whether assumptions are factually true, or independently determine whether a source is reliable. Confidence and precision are checked for basic numeric bounds only; no unsupported statistical meaning is assigned. Sensitivity ranges are checked for completeness and ordering, not calibrated. Reviewer identity is compared with the owner field only and does not establish organizational independence. A PASS is not a forecast validation, stress-test certification, or proof of risk-control effectiveness.

## Safety and verification
The evaluator is read-only, performs no network calls, and does not change runtime/game files. It writes output only when an output path is explicitly supplied. Included self-tests must be reported as **NOT RUN** unless actually executed. Commit/fetch-back confirmation is separate from tests, Actions, Pages deployment, and operational validation.
