# Phase 395 — Stress-Test Results Reconciliation and Decision Traceability

## Purpose
A deterministic, read-only metadata audit that reconciles declared stress-test outputs with expected values and baselines, identifies variance and scenario-version mismatches, and checks that decisions and follow-up actions remain traceable to the results that informed them.

## Usage
`node <script> --input register.json [--output report.json]`
`node <script> --self-test`

The exported `evaluate(input, nowValue)` accepts an injected clock. The CLI may override it through `AUDIT_NOW`.

## Input model
Root arrays:
- `scenarios`: `id`, `version`, `baselineAt`
- `results`: `id`, `scenarioId`, `scenarioVersion`, `executedAt`, `evidenceReference`, numeric `expectedValue`, `actualValue`, `baselineValue`, optional non-negative `tolerance`
- `decisions`: `id`, `resultId`, `scenarioVersion`, `owner`, `rationale`, `approver`, `approvedAt`, `decidedAt`, and `actionIds`
- `actions`: `id`, `decisionId`, `owner`, `dueAt`, `status`, optional `closureEvidenceReference`

## Checks
1. Duplicate scenario, result, and decision identifiers.
2. Scenario baseline and version metadata.
3. Result-to-scenario linkage and version currency.
4. Expected, actual, baseline and tolerance values; variance calculation.
5. Result evidence reference completeness.
6. Decision-to-result linkage, matching scenario version, owner, rationale, approver and dates.
7. Follow-up action linkage, ownership, due dates, overdue status and closure evidence.

Variance is calculated as actual minus expected. Tolerance is applied as an absolute difference bound when supplied. Results are not aggregated across currencies or unlike units; the caller must provide comparable values.

## Status
- `PASS`: no programmed metadata or configured tolerance issue.
- `REVIEW`: incomplete traceability or data-quality issue.
- `BLOCKED`: duplicate identifiers, superseded result version, variance beyond configured tolerance, decision-version mismatch, or overdue open action.
- CLI exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED or invalid invocation.

## Interpretation limits
The audit does not rerun a stress test, verify the model, establish whether expected values are appropriate, or inspect evidence contents. Numeric reconciliation is meaningful only when expected, actual, baseline and tolerance values share compatible units and methodology. A baseline is reported but not interpreted as a forecast. Decision and action links are checked as metadata, not proof that governance approvals or actions were effective. PASS means only that supplied records passed these programmed checks.

## Safety and verification
The evaluator is read-only, makes no network calls, and does not modify runtime/game files. It writes a report only when an output path is explicitly supplied. Included self-tests are **NOT RUN** unless executed in the current cycle. Commit/fetch-back confirmation is distinct from tests, Actions, Pages deployment and operational validation.
