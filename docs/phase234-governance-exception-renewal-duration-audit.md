# Phase234 — Governance Assurance Exception Renewal, Recurrence and Cumulative Duration Audit

## Purpose
Read-only verification of exception renewal chains, renewal authorization, independent review, current risk reassessment, term continuity, recurrence limits, and cumulative duration.

## Registers
Each JSON register declares `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Exceptions**: unique exception ID, status, start/expiry timestamps, integer term days, renewal chain ID, policy reference/digest, and approval reference/digest.
- **Renewals**: unique renewal ID, prior/new exception IDs, approver and approval evidence, approval/review timestamps, rationale, current risk assessment reference/digest, and optional independent reviewer ID.
- **Policy**: non-negative integer limits `maxRenewals`, `maxCumulativeDays`, `maxSingleTermDays`, and `maxRenewalGapDays`.

## Blocking controls
Invalid/expired active terms, missing evidence, unknown or mismatched chain links, unapproved renewals, absent current risk reassessment, non-independent reviewer, prior exception not terminated, gaps/overlaps, renewal-register count mismatch, and exceeded recurrence/duration limits are blockers.

## CLI
```sh
node scripts/phase234-governance-exception-renewal-duration-audit.mjs --self-test
node scripts/phase234-governance-exception-renewal-duration-audit.mjs --check --exceptions data/exceptions.json --renewals data/renewals.json --policy data/policy.json --now 2027-01-04T00:00:00Z --out reports/phase234.json
```
All paths are confined to the repository. Findings are downstream stop conditions.

## Verification boundary
This audit validates recorded renewal governance and duration arithmetic; it does not grant renewal authority or determine whether residual risk is acceptable. Syntax checks, self-tests, and independent review remain separate gates.
