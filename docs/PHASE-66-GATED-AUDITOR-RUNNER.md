# Phase66 — Gated Phase44/45 Auditor Runner

## Purpose

Run the existing Phase44 first-divergence auditor and Phase45 population-ledger auditor only after Phase65 has accepted the exact normalized input files. Capture both reports, process exit codes, input hashes and report hashes in one receipt.

Phase44 intentionally exits 2 when it locates a divergence requiring owner review. That is not automatically a runner failure: the report is accepted only when its status is `FIRST_DIVERGENCE_LOCATED_OWNER_REVIEW_REQUIRED` or `NO_DIVERGENCE_IN_CAPTURED_EVIDENCE`, it contains exactly three comparisons, and identity failures are empty. Phase45 must report `POPULATION_LEDGER_RECONCILED` across exactly three reports with no identity failures.

## Run

```bash
node --check scripts/phase66-run-phase44-45-auditors.mjs
node scripts/phase66-run-phase44-45-auditors.mjs --self-test
node scripts/phase66-run-phase44-45-auditors.mjs \
  --phase65-report artifacts/lane-b-package/chain/phase65-normalized-evidence-gate.json \
  --phase44-input artifacts/lane-b-package/normalized/phase44-cross-build-runs.json \
  --phase45-input artifacts/lane-b-package/normalized/phase45-population-ledger-input.json \
  --out44 artifacts/lane-b-package/chain/phase44-first-divergence-owner.json \
  --out45 artifacts/lane-b-package/chain/phase45-population-ledger.json \
  --receipt artifacts/lane-b-package/chain/phase66-auditor-receipt.json
```

Only `PHASE44_45_AUDITORS_ACCEPTED` is a valid handoff to Phase47. The receipt's input and output hashes must be retained as source evidence for Phase48.

## Safety

This runner executes only the existing read-only evidence auditors. It does not launch a simulation, modify runtime, alter RNG/scheduler state, infer causal ownership, repair code, commit evidence artifacts, or deploy.


## Working-directory independence

Phase44 and Phase45 auditor scripts are resolved as sibling files of this runner using `import.meta.url`. The runner no longer assumes the caller's current working directory is the repository root.
