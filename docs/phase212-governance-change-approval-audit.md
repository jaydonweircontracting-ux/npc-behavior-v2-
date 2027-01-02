# Phase212 — Governance Change Approval and Separation-of-Duties Audit

## Purpose
Audit governance changes for accountable ownership, risk classification, independent authorization, bounded approval windows, required pre-execution tests, rollback readiness, and evidence that unauthorized execution is blocked.

## Inputs
- Change set: schema version 1, unique change IDs, owner, risk class (LOW, MEDIUM, HIGH, CRITICAL), scope, request reference and SHA-256, approval window, required test IDs, and rollback plan reference/digest.
- Approval register: one unique approval per change, independent authorized approver, approval timestamp inside the authorization window, reference/digest, and authority verification.
- Verification register: required test results and evidence, independently verified rollback readiness, execution authorization/block evidence, independent verification, and zero missing evidence.

## Run
```bash
node --check scripts/phase212-governance-change-approval-audit.mjs
node scripts/phase212-governance-change-approval-audit.mjs --self-test
node scripts/phase212-governance-change-approval-audit.mjs --changes <changes.json> --approvals <approvals.json> --verification <verification.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid evidence, missing approval, self-approval, malformed digest, failed required tests, missing rollback readiness, expired authorization window, and mutation.

Approval windows must be valid, contain the approval timestamp, and remain unexpired at audit time. Expired windows are blocked even when the recorded approval timestamp falls inside the historical window.

## Authority boundary
This audit is read-only. It does not approve or execute changes, mutate approval records, modify production, or alter runtime state. Success is GOVERNANCE_CHANGE_APPROVAL_VERIFIED_READ_ONLY; failures are blocked.
