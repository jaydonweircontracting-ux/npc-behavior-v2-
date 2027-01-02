# Phase 397 — Remediation Effectiveness and Repeat-Failure Trend Assurance

## Purpose
A deterministic, read-only audit of recorded remediation outcomes and repeat-failure patterns. It compares validated results with declared baselines and targets, checks validation evidence and sustainment reviews, and groups records by control and root cause.

## Usage
`node <script> --input register.json [--output report.json]`
`node <script> --self-test`

The exported `evaluate(input, nowValue)` accepts an injected clock. The CLI clock may be set with `AUDIT_NOW`.

## Input model
Root arrays:
- `actions`: `id`, `controlId`, `rootCause`, `owner`, `status`; for closed actions also `baselineValue`, `targetValue`, `validatedValue`, `improvementDirection` (`increase` or `decrease`), `validatedAt`, `validationEvidenceReference`, `validator`, `nextReviewAt`.
- `observations`: `id`, `actionId`, `observedAt`, `evidenceReference`, `result` (a value of `failure` is treated as a post-remediation failure).
- `findings`: `id`, `controlId`, `rootCause`.

## Checks
1. Duplicate action, observation and finding identifiers.
2. Control and root-cause classification for recurrence grouping.
3. Closed-action baseline, target, validated value and improvement direction.
4. Target achievement and outcome worsening.
5. Validation date, evidence reference and validator identity.
6. Validator/owner equality as an independence warning only.
7. Sustainment review date presence and due status.
8. Observation linkage, date, evidence and explicit failure results.
9. Repeated remediation/finding records sharing a control and root cause.

## Status and exit codes
- `PASS`: no programmed metadata or configured target issue.
- `REVIEW`: incomplete metadata, repeat-pattern signal, independence concern or due sustainment review.
- `BLOCKED`: duplicate identifiers, unmet declared target or a post-remediation failure observation.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED or invalid invocation.

## Interpretation limits
The audit does not independently establish causation, calculate statistical trend significance, validate target appropriateness, or inspect evidence contents. Recurrence grouping counts supplied records sharing exact control/root-cause labels; it is not a time-windowed statistical trend. Numeric values must share compatible units and measurement methods. Validator/owner comparison does not prove independence. PASS means only that supplied records satisfy the programmed checks.

## Safety and verification
The evaluator is read-only and makes no network calls. It writes a report only when an output path is explicitly supplied. Runtime/game files are outside scope. Included self-tests are **NOT RUN** unless executed during the current cycle. Commit and fetch-back confirmation do not imply Actions, Pages deployment or operational validation.
