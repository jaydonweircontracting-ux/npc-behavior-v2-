# Phase131 — Retention Custody Checkpoint Audit

## Purpose
Verify a recent, read-only custody checkpoint against the Phase130 retention-manifest report. Confirm exact manifest/chain identity, a current checkpoint, independent review, complete evidence, and continued append-only/no-delete controls.

## Inputs
- The Phase130 report and checkpoint handoff must both carry `phase129Status=GOVERNANCE_EVIDENCE_CHAIN_SEALED_NOT_EXECUTED`; the values must match.
- Clean Phase130 manifest report with exact SHA-256 binding.
- Matching manifest ID, chain ID, seal, authorization, policy, retention deadline, and manifest-record hash.
- One custody acknowledgement and at least one independent reviewer with no identity overlap.
- Checkpoint no older than 30 days with at least three unique PASS evidence records.
- Explicit hash/entry-count match and read-only archive access; no writes, mutations, or deletion.

## Run
```bash
node --check scripts/phase131-retention-custody-checkpoint.mjs
node scripts/phase131-retention-custody-checkpoint.mjs --self-test
node scripts/phase131-retention-custody-checkpoint.mjs --manifestReport artifacts/phase130/retention-manifest-report.json --checkpoint artifacts/phase131/retention-custody-checkpoint.json --out artifacts/phase131/retention-custody-checkpoint-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RETENTION_CUSTODY_CHECKPOINT_VERIFIED_READ_ONLY` or `GOVERNANCE_RETENTION_CUSTODY_CHECKPOINT_BLOCKED`. This is a supplied-evidence audit only; it does not access or modify an external archive. No archive write, deletion, renewal, deployment, or runtime operation is performed or authorized.
