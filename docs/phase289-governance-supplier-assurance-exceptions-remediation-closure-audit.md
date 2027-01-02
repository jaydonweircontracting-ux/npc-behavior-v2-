# Phase289 — Governance Supplier Assurance Exceptions, Remediation and Closure Assurance Audit

## Purpose
Read-only assessment of supplier assurance exceptions, approval traceability, expiry enforcement, remediation timeliness, residual-risk acceptance, and closure effectiveness.

## Input
JSON object containing an `exceptions` array. Required fields: `id`, `supplier`, `requirement`, `reason`, `riskOwner`, `approvedBy`, `approvedAt`, `expiresAt`, `status`, and `remediationPlan`. Optional fields: `remediationDueAt`, `closureEvidence`, `effectivenessVerified`, `residualRisk`, `executiveAcceptance`, `reassessmentRequired`, `reassessedAt`, and `remediationOverdue`.

## Checks
- Required metadata, unique IDs, and approval attribution.
- Parseable approval and expiry dates with valid ordering.
- Expired exceptions that remain open.
- Due dates for open remediation.
- Closure evidence and independent effectiveness verification.
- Executive acceptance for critical residual risk.
- Required reassessment and overdue remediation indicators.

## Usage
```sh
node scripts/phase289-governance-supplier-assurance-exceptions-remediation-closure-audit.mjs --input exception-register.json
node scripts/phase289-governance-supplier-assurance-exceptions-remediation-closure-audit.mjs --input exception-register.json --output exception-audit.json
node scripts/phase289-governance-supplier-assurance-exceptions-remediation-closure-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation/input errors.

## Assurance boundary
The audit evaluates supplied exception records only. It does not establish whether an approver held delegated authority, validate evidence artifacts, determine risk acceptability, or prove remediation effectiveness. Those require independent governance and control-owner review.
