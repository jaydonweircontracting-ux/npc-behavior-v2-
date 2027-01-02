# Phase131 — Evidence Custody Handoff Audit

## Purpose
Verify a two-person custody receipt for the Phase130 evidence inventory. Check exact manifest and Phase129 report hashes, inventory identity, distinct releasing and receiving custodians, integrity acknowledgements, a bounded retention period, and metadata-only transfer claims. This phase does not copy, upload, archive, delete, or mutate evidence.

## Inputs
- Phase130 retention-manifest audit report, original manifest, and Phase129 seal report.
- Exact Phase129 sealed status carried unchanged through the Phase130 report, custody receipt, and Phase131 audit output.
- Custody receipt bound to the exact report, manifest, and chain-report SHA-256 values.
- Two distinct parties with EVIDENCE_CUSTODIAN and INDEPENDENT_RECEIVING_CUSTODIAN roles, both acknowledging integrity checks.
- Receipt ID, storage locator, receipt time, and retention deadline no more than ten years ahead.
- Explicit read-only source and false transfer, archive-write, mutation, deletion, production-write, runtime, and execution flags.

## Run
```bash
node --check scripts/phase131-evidence-custody-handoff.mjs
node scripts/phase131-evidence-custody-handoff.mjs --self-test
node scripts/phase131-evidence-custody-handoff.mjs --manifestReport artifacts/phase130/evidence-manifest-report.json --manifest artifacts/phase130/evidence-manifest.json --chainReport artifacts/phase129/evidence-chain-report.json --custody artifacts/phase131/evidence-custody-receipt.json --out artifacts/phase131/evidence-custody-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_EVIDENCE_CUSTODY_HANDOFF_VERIFIED_METADATA_ONLY` or `GOVERNANCE_EVIDENCE_CUSTODY_HANDOFF_BLOCKED`. VERIFIED means the supplied receipt and custody metadata are internally consistent. It does not attest that a storage locator is externally accessible or that a physical transfer occurred. No copy, archive write, deletion, release, renewal, deployment, or runtime action is performed or enabled.
