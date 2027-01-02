# Phase229 — Governance Assurance Exception Waiver and Expiry Control Audit

## Purpose
Read-only validation of control exceptions and waivers, including request scope, risk rationale, independent approval, approval-to-request binding, maximum duration, expiry, and revocation evidence. This audit does not grant, extend, or revoke exceptions.

## Registers
Each JSON register must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Exceptions**: `items[]` with `exceptionId`, `controlId`, `requirementId`, reason, risk statement, severity, requestor, control owner, request timestamp, expiry timestamp, evidence reference/digest, and status (REQUESTED/ACTIVE/REVOKED/EXPIRED). Revoked records also require revocation timestamp/reference/digest.
- **Approvals**: `items[]` with exception ID, independent approver, approval timestamp, APPROVE decision, approval reference/digest, and `scopeDigest` matching the exception evidence digest.
- **Policy**: `maxDaysBySeverity` maps severity to a positive maximum waiver duration in days.

## Blocking controls
The audit blocks missing or duplicate records, incomplete scope/risk rationale, invalid request evidence, expired/invalid dates, missing policy, excessive duration, absent or non-independent approval, approval outside the request/expiry window, non-APPROVE decisions, approval evidence or scope-digest mismatch, invalid status, and incomplete revocation evidence. Orphan approvals are also reported.

## CLI
```sh
node scripts/phase229-governance-exception-waiver-expiry-audit.mjs --self-test
node scripts/phase229-governance-exception-waiver-expiry-audit.mjs --check --exceptions data/exceptions.json --approvals data/approvals.json --policy data/policy.json --now 2027-01-03T00:00:00Z --out reports/phase229.json
```
All paths are confined to the repository. Any reported issue or register error is a downstream stop condition.

## Verification boundary
A PASS establishes consistency of supplied waiver attestations, not the substantive adequacy of the risk assessment or the legal authority of an approver. Syntax checks, self-tests, and independent review remain separate gates.
