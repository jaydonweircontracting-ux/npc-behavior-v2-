# Phase133 — Custody Succession and Continuity Audit

## Purpose
Verify a documented evidence-custody succession against the Phase132 reconciliation report. Confirm exact chain identity, distinct outgoing and successor custodians, acknowledged handoff, continuous custody, and unchanged source records.

## Inputs
- Clean Phase132 reconciliation report with exact SHA-256 binding.
- Matching reconciliation, checkpoint, manifest, chain, seal, authorization, and policy identifiers.
- Distinct outgoing and successor custodian identities with explicit acknowledgements.
- Valid handoff and acceptance timestamps, exact reconciliation-record hash, and unique handoff evidence.
- Explicit no-continuity-gap, evidence-integrity, read-only, no-mutation, and hold-maintained attestations.

## Run
```bash
node --check scripts/phase133-custody-succession-audit.mjs
node scripts/phase133-custody-succession-audit.mjs --self-test
node scripts/phase133-custody-succession-audit.mjs --reconciliationReport artifacts/phase132/custody-exception-reconciliation-report.json --transfer artifacts/phase133/custody-succession.json --out artifacts/phase133/custody-succession-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_CUSTODY_SUCCESSION_VERIFIED_READ_ONLY` or `GOVERNANCE_CUSTODY_SUCCESSION_BLOCKED`. This verifies supplied handoff evidence only. It does not transfer custody, modify records, write an archive, release the hold, or authorize execution.
