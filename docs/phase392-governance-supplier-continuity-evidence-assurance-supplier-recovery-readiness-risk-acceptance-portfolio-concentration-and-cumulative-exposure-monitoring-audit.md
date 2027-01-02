# Phase 392 — Risk Acceptance Portfolio Concentration and Cumulative Exposure Monitoring

## Purpose
A deterministic, read-only metadata audit of accepted risk exposure across suppliers, services, risk categories, and declared correlated dependencies. It highlights concentrations, incomplete exposure data, configured threshold breaches, and governance gaps that may be obscured when acceptances are reviewed individually.

## Usage
`node <script> --input register.json [--output report.json]`
`node <script> --self-test`

The exported `evaluate(input, nowValue)` function accepts an injected clock for repeatable evaluation. The CLI may override its default clock using `AUDIT_NOW`.

## Input
- `acceptances`: array of acceptance records.
- `thresholds`: optional nested thresholds keyed by dimension and currency, e.g. `thresholds.supplier.CAD`.
- `correlatedDependencies`: optional records describing shared dependencies.

Acceptance metadata: `id`, `supplierId`, `serviceId`, `riskCategory`, `exposureValue`, `currency`, `portfolioOwner`, `escalationRoute`, `approval.authority`, `approval.approvedAt`, `expiresAt`, `status`, `reviewStatus`, and optional `linkedRiskIds`.

Dependency metadata: `id`, `dependencyGroup`, `acceptanceIds`, `owner`, and `lastReviewedAt`.

## Audit checks
1. Required supplier, service, and risk-category identifiers.
2. Non-negative numeric exposure and explicit currency.
3. Aggregation by supplier, service, category, supplier-service, and supplier-category, separated by currency.
4. Configured threshold breaches for each supported dimension/currency.
5. Missing portfolio owner, escalation route, approval authority/date, or expiry.
6. Expired acceptances and explicitly overdue reviews.
7. Potentially overlapping risk links.
8. Correlated dependency completeness, ownership, and review-date metadata.
9. Incomplete aggregate warnings where any contributing record has invalid exposure.

## Status and exit codes
- `PASS`: no programmed metadata issues.
- `REVIEW`: one or more review-level data or governance issues.
- `BLOCKED`: expired acceptance, overdue accepted-risk review, duplicate ID, or configured concentration threshold breach.
- CLI exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED or invalid invocation.

Issues include stable codes and either REVIEW or BLOCKER severity.

## Interpretation limits
Exposure is summed only within a single aggregation dimension and currency; no foreign-exchange conversion is performed. Thresholds are enforced only when explicitly supplied. Aggregates are concentration indicators, not actuarial loss estimates, expected loss, capital requirements, or probability calculations. Correlation records are declared metadata; the audit does not infer statistical correlation or contagion. Missing exposure is excluded from totals and flagged, so totals may understate actual exposure. The audit does not inspect evidence contents, authenticate approvals, or establish control operation or effectiveness. PASS means only that supplied metadata passed these checks.

## Safety and verification
The evaluator does not mutate input or repository state and makes no network calls. It writes a report only when an output path is explicitly provided. Included self-tests must be reported as NOT RUN unless actually executed. Commit/fetch-back verification is not equivalent to running tests, Actions, Pages deployment, or verifying operational effectiveness.
