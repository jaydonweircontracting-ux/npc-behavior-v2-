# Phase129 — Governance Evidence-Chain Seal and Integrity Audit

## Purpose
Seal the five-report Phase124–128 governance evidence chain using exact SHA-256 hashes. Verify expected statuses, clean findings, consecutive report-hash links, stable authorization/packet/policy identity, and the continuing unreleased freeze hold.

## Inputs
- Phase124 authorization evidence report.
- Phase125 change-control plan report.
- Phase126 independent approval report.
- Phase127 pre-execution readiness report.
- Phase128 change-freeze hold report.
- All five reports must be clean and in their expected not-executed states.

## Run
```bash
node --check scripts/phase129-evidence-chain-seal.mjs
node scripts/phase129-evidence-chain-seal.mjs --self-test
node scripts/phase129-evidence-chain-seal.mjs --phase124 artifacts/phase124/authorization-boundary-report.json --phase125 artifacts/phase125/change-control-plan-report.json --phase126 artifacts/phase126/change-control-approval-report.json --phase127 artifacts/phase127/pre-execution-readiness-report.json --phase128 artifacts/phase128/change-freeze-watch-report.json --out artifacts/phase129/evidence-chain-seal.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_EVIDENCE_CHAIN_SEALED_NOT_EXECUTED` or `GOVERNANCE_EVIDENCE_CHAIN_SEAL_BLOCKED`. The seal is a deterministic integrity reference for these exact report bytes; it is not a digital signature, trusted timestamp, release authorization, or execution permission. No policy, archive, production, or runtime state is changed.
