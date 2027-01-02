# Phase262 — Governance Finding Severity, Risk Acceptance and Exception Expiry Audit

## Purpose
A read-only register audit for finding severity calibration, risk acceptance authority, compensating controls, residual-risk ownership, review dates, and exception expiry.

## Input
UTF-8 JSON containing three arrays:
- `findings`: `id`, `severity` (low, moderate/medium, high, critical), optional `impact`, `likelihood`, `severityRationale`, and `owner`.
- `riskAcceptances`: `id`, `findingId`, `requestedBy`, `acceptedBy`, `rationale`, `residualRiskOwner`, `reviewAt`, and non-empty `compensatingControls`.
- `exceptions`: `id`, `findingId`, `expiresAt`, `status`, `owner`, and `compensatingControl`.

Dates must be parseable by JavaScript Date. An exception past its expiry is blocked unless its status is `closed`. Requester and approver must be distinct when both are supplied.

## Run
```sh
node scripts/phase262-governance-finding-risk-exception-audit.mjs --self-test
node scripts/phase262-governance-finding-risk-exception-audit.mjs --input docs/fixtures/risk-register.json
node scripts/phase262-governance-finding-risk-exception-audit.mjs --input docs/fixtures/risk-register.json --output docs/fixtures/risk-audit-report.json
```

Output paths are confined to the repository root. Without `--output`, JSON is written to stdout.

## Checks
- unique IDs and valid severity values;
- severity rationale and optional impact/likelihood under-calibration signal;
- finding references, approval authority and separation of duties;
- residual-risk owner, review date, and compensating controls;
- exception expiry, ownership, and control documentation.

## Result
`PASS` means no blocker-level issues; warnings may remain. `BLOCKED` means at least one blocker. Exit codes: `0` PASS, `2` BLOCKED, other non-zero for usage or input errors.

## Assurance boundary
The audit validates register completeness and internal consistency only. Severity calibration is a heuristic based on declared impact/likelihood labels; it is not an independent risk assessment. It does not grant acceptance, extend exceptions, or mutate registers. No network or deployment actions occur.
