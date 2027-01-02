# Phase196 — Governance Evidence Chain Replay and Tamper-Resistance Audit

## Purpose
Verify that a governance evidence chain is internally replayable and resistant to record substitution, stale snapshot reuse, duplicate identifiers, duplicate replay nonces, broken predecessor links, and tampered payloads. This phase is read-only and grants no execution authority.

## Evidence contract
The chain manifest uses schema version 1 and contains a non-empty ordered `entries` array, a unique chain ID, a declared head digest, zero omitted entries, no truncation, and a read-only attestation. Each entry binds its sequence, unique entry ID, unique replay nonce, timestamp, snapshot ID, payload, payload digest, predecessor digest, and entry digest. The first predecessor is the literal `GENESIS`; each later predecessor must equal the preceding entry digest.

Entry digests are SHA-256 over JSON serialization of the object containing exactly `sequence`, `entryId`, `replayNonce`, `recordedAt`, `snapshotId`, `payload`, and `previousDigest`. Payload digests are SHA-256 over JSON serialization of the payload. Snapshot observations must independently attest an immutable, complete, non-truncated, non-superseded source and match the declared snapshot digest.

## Run
```bash
node --check scripts/phase196-governance-evidence-chain-replay-audit.mjs
node scripts/phase196-governance-evidence-chain-replay-audit.mjs --self-test
node scripts/phase196-governance-evidence-chain-replay-audit.mjs --chain <chain.json> --snapshots <snapshots.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests exercise a valid chain and negative cases for duplicate identifiers, stale snapshot substitution, replay nonce reuse, broken predecessor links, altered payloads, and truncation.

## Authority boundary
A successful result is `GOVERNANCE_EVIDENCE_CHAIN_REPLAY_RESISTANT_READ_ONLY`; any failed invariant produces `GOVERNANCE_EVIDENCE_CHAIN_REPLAY_BLOCKED`. The audit never repairs evidence, rewrites chain entries, exports records, sends notifications, or performs production/runtime writes. The CLI's local snapshot loader cannot independently prove immutable provenance; successful evaluation requires independently collected snapshot attestations through the exported `evaluate` interface.
