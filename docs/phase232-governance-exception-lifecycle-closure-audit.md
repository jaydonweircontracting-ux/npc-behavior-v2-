# Phase232 — Governance Control Exception Lifecycle and Closure Evidence Audit

## Purpose
Read-only assurance of the control-exception lifecycle from opening and independent approval through active monitoring and evidence-backed closure. This phase does not approve exceptions, alter controls, change registers, or write to production systems.

## Input registers
Each JSON register must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Exceptions**: unique `exceptionId`, control, owner, control owner, risk level, rationale, compensating control, opening and due timestamps, evidence digest, and status (`OPEN`, `IN_PROGRESS`, or `CLOSED`).
- **Approvals**: exactly one approval per exception, with unique ID, independent approver, `APPROVED` status, timestamp, decision digest, and matching exception evidence digest.
- **Closures**: exactly one closure for each closed exception, with evidence reference/digest, timestamp, independent verifier, `controlRestored: true`, `residualRiskAccepted: false`, and matching exception evidence digest.
- **Policy**: optional `maxExceptionDays` (positive integer; defaults to 90).

## Blocking conditions
Missing or duplicate IDs, invalid metadata or timestamps, excessive or negative due windows, overdue active exceptions, absent/duplicate approvals, owner/control-owner self-approval, digest mismatches, approvals predating the exception or from the future, closed exceptions without exactly one valid closure, active exceptions with closure records, non-independent closure verification, incomplete restoration evidence, accepted residual risk, and orphan approval/closure records all block verification.

## CLI
```sh
node --check scripts/phase232-governance-exception-lifecycle-closure-audit.mjs
node scripts/phase232-governance-exception-lifecycle-closure-audit.mjs --self-test
node scripts/phase232-governance-exception-lifecycle-closure-audit.mjs --check --exceptions data/exceptions.json --approvals data/approvals.json --closures data/closures.json --policy data/policy.json --now 2027-01-03T00:00:00Z --out reports/phase232.json
```

All input/output paths are confined to the repository. The evaluator is read-only with respect to governance and production registers; an optional report file is an explicit local CLI output. Any issue or register-integrity error is a downstream stop condition.

## Verification boundary
This audit validates supplied records and attestations; it cannot independently prove that source evidence is authentic or that a compensating control operated effectively. Syntax checks, self-tests, evidence-owner confirmation, and independent review are separate verification gates.
