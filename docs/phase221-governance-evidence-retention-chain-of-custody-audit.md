# Phase221 — Governance Evidence Retention and Chain-of-Custody Audit

## Purpose
Verify governance evidence remains authentic, immutable, retained under an enforced policy, and traceable through an unbroken custody history. Transfers require acknowledgement by the receiving custodian.

## Inputs
- Evidence register: unique evidence IDs, policy references, source references, SHA-256 content digests, creation timestamps, immutability verification and digest, disposition, and authorized disposal evidence where applicable.
- Custody event register: unique event IDs, evidence references, actor, action, location, timestamp, integrity and event digests, previous-event digest, and receiving-custodian acknowledgement for transfers.
- Retention policy register: unique policy IDs, classification, positive retention period in days, SHA-256 policy digest, and explicit enforcement.
- All registers require schema version 1, zero missing count, and explicit read-only attestation.

## Run
```bash
node --check scripts/phase221-governance-evidence-retention-chain-of-custody-audit.mjs
node scripts/phase221-governance-evidence-retention-chain-of-custody-audit.mjs --self-test
node scripts/phase221-governance-evidence-retention-chain-of-custody-audit.mjs --evidence <evidence.json> --events <events.json> --policy <policy.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid evidence, missing retention policy, broken custody chain, malformed content digest, missing immutability verification, and unacknowledged transfer.

## Authority boundary
This audit is read-only. It does not alter evidence, change retention policies, transfer custody, or dispose of records. Success is `GOVERNANCE_EVIDENCE_RETENTION_CHAIN_OF_CUSTODY_VERIFIED_READ_ONLY`; failures are blocked.
