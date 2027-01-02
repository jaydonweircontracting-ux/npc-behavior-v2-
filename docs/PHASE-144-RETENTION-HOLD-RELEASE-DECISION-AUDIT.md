# Phase144 — Retention Hold Release Decision Audit

## Purpose
Verify a separate dual-control decision authorizing a hold-release action after Phase143 eligibility verification. This phase audits the decision record only and does not release the hold.

## Inputs
- Clean Phase143 eligibility report and exact SHA-256.
- Matching assessment, chain, manifest, seal, authorization, and policy identifiers.
- Separate authorized release authority and independent witness.
- Explicit authorized-but-not-applied state and false release/execution/mutation flags.

## Run
```bash
node --check scripts/phase144-retention-hold-release-decision-audit.mjs
node scripts/phase144-retention-hold-release-decision-audit.mjs --self-test
node scripts/phase144-retention-hold-release-decision-audit.mjs --eligibilityReport artifacts/phase143/hold-release-eligibility-report.json --decision artifacts/phase144/hold-release-decision.json --out artifacts/phase144/hold-release-decision-report.json
```

## Boundary
A clean result authorizes only a separate hold-release application record; it does not release the hold or authorize execution, renewal, deletion, or mutation.
