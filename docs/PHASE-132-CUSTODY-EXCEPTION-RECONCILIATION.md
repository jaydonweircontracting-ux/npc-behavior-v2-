# Phase132 — Custody Exception and Evidence Reconciliation Audit

## Purpose
Reconcile a custody exception register against the Phase131 read-only checkpoint. Require every listed exception to be closed with unique resolution evidence, independent review, unchanged source records, and the continued execution hold.

## Inputs
- Clean Phase131 checkpoint report with exact SHA-256 binding.
- Matching checkpoint, manifest, chain, seal, authorization, and policy identifiers.
- Exception records with unique IDs, CLOSED status, resolution references, SHA-256 evidence, and valid closure timestamps; zero unresolved exceptions.
- At least two distinct independent reviewers, separate from Phase131 checkpoint reviewers.
- Explicit read-only status and false source mutation, archive write, deletion, hold release, execution, renewal, production, and runtime flags.

## Run
```bash
node --check scripts/phase132-custody-exception-reconciliation.mjs
node scripts/phase132-custody-exception-reconciliation.mjs --self-test
node scripts/phase132-custody-exception-reconciliation.mjs --checkpointReport artifacts/phase131/retention-custody-checkpoint-report.json --reconciliation artifacts/phase132/custody-exception-reconciliation.json --out artifacts/phase132/custody-exception-reconciliation-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_CUSTODY_EXCEPTION_RECONCILIATION_VERIFIED_READ_ONLY` or `GOVERNANCE_CUSTODY_EXCEPTION_RECONCILIATION_BLOCKED`. This is a supplied-record audit only. It does not close exceptions, alter evidence, write an archive, release the hold, or authorize execution.
