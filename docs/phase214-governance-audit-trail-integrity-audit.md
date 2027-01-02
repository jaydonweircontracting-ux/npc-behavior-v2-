# Phase214 — Governance Audit-Trail Chain-of-Custody and Integrity Audit

## Purpose
Verify ordered audit events, unique event identities, actor/action/target provenance, linked event digests, independent chain verification, complete event inventory, and final ledger sealing.

## Inputs
- Ledger: schema version 1, ledger ID and owner, chronological events, unique event IDs, actor/action/target/timestamp, previous-event digest, event digest, final digest, and explicit zero missing events.
- Observations: independently observed event digests, chain-verification evidence, independent verifier identities, final digest and seal verification, and explicit zero unverified events.

## Run
```bash
node --check scripts/phase214-governance-audit-trail-integrity-audit.mjs
node scripts/phase214-governance-audit-trail-integrity-audit.mjs --self-test
node scripts/phase214-governance-audit-trail-integrity-audit.mjs --ledger <ledger.json> --observations <observations.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover a valid sealed chain, malformed chain link, out-of-order events, actor self-verification, missing events, failed ledger seal, and mutation.

## Authority boundary
This audit is read-only. It does not append, alter, repair, or delete audit events; it does not modify production or runtime state. Success is GOVERNANCE_AUDIT_TRAIL_VERIFIED_READ_ONLY; failures are blocked.
