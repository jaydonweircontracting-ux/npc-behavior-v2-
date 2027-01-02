# Phase215 — Governance Exception Monitoring and Expiry Enforcement Audit

## Purpose
Verify active exceptions remain bounded, independently approved, within their authorized duration, periodically reviewed, backed by compensating controls, and automatically blocked/revoked after expiry.

## Inputs
- Exception register: schema version 1, unique IDs, owner/scope/control, independent approval and digest, approval/expiry timestamps, maximum duration, status, compensating control, and review interval.
- Monitoring observations: effective compensating control, fresh independent review, expiry enforcement evidence, revocation after expiry, post-expiry access blocking, and zero unmonitored or unenforced exceptions.

## Run
```bash
node --check scripts/phase215-governance-exception-monitoring-audit.mjs
node scripts/phase215-governance-exception-monitoring-audit.mjs --self-test
node scripts/phase215-governance-exception-monitoring-audit.mjs --exceptions <exceptions.json> --monitoring <monitoring.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid exception monitoring, expiry, self-approval, stale review, unenforced expiry, missing inventory, and mutation.

## Authority boundary
This audit is read-only. It does not approve, extend, revoke, or modify exceptions or production/runtime state. Success is GOVERNANCE_EXCEPTION_MONITORING_VERIFIED_READ_ONLY; failures are blocked.
