# Phase 393 — Risk Acceptance Correlation Scenario and Aggregate Stress Testing

## Purpose
A deterministic, read-only metadata audit that applies explicitly declared stress assumptions to accepted exposure records. It organizes scenario impacts by currency, checks scenario governance metadata, and flags configured stressed-exposure threshold breaches and incomplete correlated-dependency descriptions.

## Usage
`node <script> --input register.json [--output report.json]`
`node <script> --self-test`

The exported `evaluate(input, nowValue)` accepts an injected evaluation clock. The CLI may set it through `AUDIT_NOW`.

## Input model
- `acceptances`: records with `id`, `exposureValue`, and `currency`.
- `scenarios`: scenario records with `id`, `owner`, `description`, `reviewedAt`, `evidenceReference`, `assumptions`, `impacts`, optional `thresholds`, and optional `correlatedDependencyGroups`.

Each impact references an `acceptanceId` and may supply `stressMultiplier` (at least 1) and/or `additionalExposure` (non-negative). The computed amount is base exposure multiplied by the multiplier (default 1) plus additional exposure (default 0). Each scenario's thresholds are keyed by currency.

Correlated dependency group metadata includes `groupId`, `acceptanceIds` (at least two), and `evidenceReference`.

## Checks
1. Duplicate acceptance and scenario identifiers.
2. Valid base exposure and currency metadata.
3. Scenario owner, description, review date, assumptions, and evidence reference.
4. Valid impact references and non-duplicated acceptance impacts.
5. Finite, non-negative stress arithmetic and currency-separated totals.
6. Configured scenario threshold breaches.
7. Correlated dependency group membership and evidence-reference completeness.

## Status
- `PASS`: no programmed metadata or threshold issues.
- `REVIEW`: incomplete or inconsistent records require human review.
- `BLOCKED`: duplicate identifiers or a configured scenario threshold breach is detected.
- CLI exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED or invalid invocation.

## Interpretation limits
This is transparent scenario arithmetic, not an actuarial, probabilistic, Monte Carlo, capital adequacy, or expected-loss model. Stress multipliers and additional exposures are user-supplied assumptions, not inferred forecasts. Currency totals are never combined across currencies and no foreign-exchange conversion is performed. The audit does not infer correlations, estimate joint failure probability, validate scenario evidence contents, or prove supplier resilience or control effectiveness. A PASS only indicates that the supplied metadata passed these programmed checks.

## Safety and verification
The evaluator is read-only, makes no network calls, and does not modify game/runtime files. It writes a report only when an output path is explicitly supplied. Included self-tests are **NOT RUN** unless executed in the current verification cycle. Commit/fetch-back confirmation is distinct from test execution, Actions, Pages deployment, and operational validation.
