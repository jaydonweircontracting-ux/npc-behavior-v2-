# Phase65 — Normalized Evidence Contract Gate

## Purpose

Independently re-open Phase64's two normalized files and verify their exact byte counts and SHA-256 values against the Phase64 report before either evidence auditor is run. Then check the three-way baseline/candidate/ledger replicate alignment and required identity fields.

## Checks

- Phase64 status is exactly `NORMALIZED_READY`.
- Input paths match the exact output paths bound in the Phase64 report.
- Both output byte lengths and SHA-256 hashes match the report.
- Exactly three baseline, candidate and population-ledger runs exist.
- Baseline/candidate seed, horizon and scenario match; build IDs are distinct.
- Every run has exact raw label, expected/served build, served/expected blob, empty page-error and rejection arrays.
- Candidate and ledger runs share replicate IDs and build/blob identity.
- Ledger runs contain initial people, final people and population-event arrays.

Relative input and output paths are resolved from the repository root derived from this script's own `import.meta.url`, not from the shell's current working directory. Absolute paths remain absolute. This keeps the Phase65 chain stable when invoked by an external runner from an isolated working directory.

The gate does not interpret event semantics, review extractor candidates, or establish causality. Phase44 and Phase45 remain responsible for their own comparisons and reconciliation.

## Run

```bash
node --check scripts/phase65-normalized-evidence-contract-gate.mjs
node scripts/phase65-normalized-evidence-contract-gate.mjs --self-test
node scripts/phase65-normalized-evidence-contract-gate.mjs \
  --phase64-report artifacts/lane-b-package/chain/phase64-normalization-report.json \
  --phase44-input artifacts/lane-b-package/normalized/phase44-cross-build-runs.json \
  --phase45-input artifacts/lane-b-package/normalized/phase45-population-ledger-input.json \
  --out artifacts/lane-b-package/chain/phase65-normalized-evidence-gate.json
```

Only `NORMALIZED_EVIDENCE_READY` permits the Phase44 and Phase45 auditors to be run as the next processing step. Their own statuses still determine acceptance.

## Safety

Read-only. No source or normalized input files are modified. No simulation, runtime mutation, owner attribution, causal claim, repair, commit of evidence artifacts or deployment is authorized.
