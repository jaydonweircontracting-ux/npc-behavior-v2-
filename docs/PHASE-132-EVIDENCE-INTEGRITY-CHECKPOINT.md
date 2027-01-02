# Phase132 — Evidence Integrity Checkpoint

## Purpose
Perform a periodic, independent re-hash of the complete Phase130 evidence inventory after the Phase131 custody handoff. Confirm the custody report, manifest, Phase129 chain report, and each listed evidence file still match their recorded SHA-256 values. Record the next checkpoint deadline without changing evidence.

## Inputs
- Phase131 custody-handoff report, Phase130 manifest report, original manifest, Phase129 chain report, and custody receipt.
- Checkpoint record bound to the exact source files.
- Two independent auditors who are not either custody party; both attest that every inventory entry and the custody receipt were checked.
- A next-check deadline within thirty days.
- Explicit false source mutation, archive write, deletion, transfer, production write, runtime, and execution flags.

## Run
```bash
node --check scripts/phase132-evidence-integrity-checkpoint.mjs
node scripts/phase132-evidence-integrity-checkpoint.mjs --self-test
node scripts/phase132-evidence-integrity-checkpoint.mjs --custodyReport artifacts/phase131/evidence-custody-report.json --manifestReport artifacts/phase130/evidence-manifest-report.json --manifest artifacts/phase130/evidence-manifest.json --chainReport artifacts/phase129/evidence-chain-report.json --custody artifacts/phase131/evidence-custody-receipt.json --checkpoint artifacts/phase132/integrity-checkpoint.json --out artifacts/phase132/integrity-checkpoint-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_EVIDENCE_INTEGRITY_CHECKPOINT_VERIFIED_NOT_MUTATED` or `GOVERNANCE_EVIDENCE_INTEGRITY_CHECKPOINT_BLOCKED`. VERIFIED means the supplied files and checkpoint attestations are consistent at audit time. It does not prove future integrity or external storage availability. No archive write, copy, deletion, release, renewal, deployment, or runtime action is performed or enabled.
