# Phase272 — Governance Security-Exception Lifecycle Audit

## Purpose
Read-only validation of temporary security/control exceptions, including business justification, scope, accountable ownership, independent approval, residual risk, compensating controls, review cadence, and expiry or revocation records.

## Input
UTF-8 JSON containing an `exceptions` array. Each record requires:
- identity/scope: `id`, `controlRef`, `businessJustification`, `scope`, `owner`, `requestedBy`;
- lifecycle: `status` (pending, approved, rejected, expired, revoked), `requestedAt`;
- risk: `residualRisk` (low, moderate/medium, high, critical).

Approved records additionally require `approvedBy`, `approvedAt`, `expiresAt`, `compensatingControls`, and `reviewCadence`. Requester and approver must differ. Approved exceptions must be time-bounded; permanent exceptions and approved critical residual risk are blocked. Revoked records require `revokedBy` and `revokedAt`.

## Run
```sh
node scripts/phase272-governance-security-exception-lifecycle.mjs --self-test
node scripts/phase272-governance-security-exception-lifecycle.mjs --input docs/fixtures/security-exception-register.json
```

The report is written to stdout. The input path is restricted to the repository root.

## Checks
- required register and unique exception identifiers;
- control reference, scope, business justification, and owner;
- valid lifecycle state and residual-risk level;
- independent requester/approver separation;
- approval chronology and expiry after approval;
- compensating controls and review cadence;
- rejection and revocation record completeness;
- prohibition of permanent exceptions and approved critical residual risk.

## Status and exit codes
`PASS` means no blocker-level issue; warnings may remain. `BLOCKED` means at least one blocker. Exit code `0` is PASS, `2` is BLOCKED, and other non-zero codes indicate usage or input errors.

## Assurance boundary
This audit validates declared exception metadata. It does not establish that compensating controls are effective, independently calculate residual risk, authenticate approvers, or revoke an exception in a live system. No network, deployment, control change, or source-register mutation occurs.
