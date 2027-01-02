# Phase199 — Governance Evidence Retention and Expiry Audit

## Purpose
Audit evidence retention windows, expiry state, periodic review freshness, custody, integrity, and disposal safeguards. Expiry is a classification state, not authorization to delete evidence.

## Input contract
Schema version 1 requires a read-only register with unique record IDs, zero omitted/unverified records, and explicit false mutation, deletion, export, and production/runtime write flags. Each record declares creation and expiry timestamps, a positive retention duration, review timestamp and interval, custody reference, state, and disposal/hold fields. Observations independently confirm presence, integrity, matching custody reference, and restricted access.

Records must have a valid retention window; state must match the evaluation clock; review must be current; expired records must explicitly show that disposal was neither authorized nor performed and that legal-hold checks occurred.

## Run
```bash
node --check scripts/phase199-governance-evidence-retention-expiry-audit.mjs
node scripts/phase199-governance-evidence-retention-expiry-audit.mjs --self-test
node scripts/phase199-governance-evidence-retention-expiry-audit.mjs --register <retention.json> --observed <custody.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid retention, duplicate IDs, expiry-state mismatch, stale review, custody mismatch, and attempted deletion.

## Authority boundary
Success is `GOVERNANCE_EVIDENCE_RETENTION_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_EVIDENCE_RETENTION_BLOCKED`. This audit never deletes, disposes of, modifies, exports, or changes access to evidence.
