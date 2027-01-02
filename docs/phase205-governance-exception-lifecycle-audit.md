# Phase205 — Governance Exception Lifecycle Audit

## Purpose
Audit time-bounded governance exceptions from approval through expiry or revocation, including compensating controls, review freshness, and extension authority.

## Input contract
Schema version 1 requires a fresh, read-only register with unique exception IDs and no omissions. Each exception must define its reason, owner, scope, affected controls, independent approver, approval evidence, effective and expiry times, and maximum duration.

Active exceptions must be unexpired and not revoked. Expired and revoked states require corresponding evidence. Periodic review must be within the declared review interval, and compensating controls must be present and independently verified. Unapproved extensions and mutation flags block the audit.

## Run
```bash
node --check scripts/phase205-governance-exception-lifecycle-audit.mjs
node scripts/phase205-governance-exception-lifecycle-audit.mjs --self-test
node scripts/phase205-governance-exception-lifecycle-audit.mjs --register <exceptions.json> --observed <evidence.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid active exception, self-approval, excessive duration, expired-state mismatch, stale review, failed compensating-control verification, and mutation.

## Authority boundary
Success is `GOVERNANCE_EXCEPTION_LIFECYCLE_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_EXCEPTION_LIFECYCLE_BLOCKED`. This audit does not approve, extend, revoke, or otherwise alter exceptions or production/runtime state.
