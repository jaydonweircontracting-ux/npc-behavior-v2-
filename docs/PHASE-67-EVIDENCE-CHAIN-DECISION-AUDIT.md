# Phase67 — Evidence Chain and Decision Audit

## Purpose

Independently bind the Phase66 auditor receipt to the exact Phase44/45 input and report files, Phase47 adapter, Phase46 causal-closure report, Phase48 integration receipt, Phase50 artifact-chain validation and Phase51 policy decision. Every supplied file is re-hashed at audit time.

## Required inputs

- Phase66 receipt plus raw Phase44/45 inputs and reports.
- Phase47 adapter report and Phase46 closure report.
- Phase48 integration receipt.
- Phase50 artifact-chain report and Phase51 decision report.

The audit checks:
1. Phase66 accepted both auditors and its recorded input/output hashes match the exact supplied files.
2. Phase48's Phase47 and Phase46 report hashes and statuses match the supplied artifacts.
3. Phase50's six source hashes match the exact Phase44/45/47/46 source artifacts and every Phase50 check passed.
4. Phase51 binds the exact Phase50 and Phase46 report hashes.
5. Phase51's decision status, review flags and proposal-only safety boundary are internally consistent.

Phase51 approval, if present, means proposal preparation/review only. It never authorizes runtime modification or deployment.

## Run

```bash
node --check scripts/phase67-evidence-chain-decision-audit.mjs
node scripts/phase67-evidence-chain-decision-audit.mjs --self-test
node scripts/phase67-evidence-chain-decision-audit.mjs \
  --phase66-receipt artifacts/lane-b-package/chain/phase66-auditor-receipt.json \
  --phase44-input artifacts/lane-b-package/normalized/phase44-cross-build-runs.json \
  --phase44-report artifacts/lane-b-package/chain/phase44-first-divergence-owner.json \
  --phase45-input artifacts/lane-b-package/normalized/phase45-population-ledger-input.json \
  --phase45-report artifacts/lane-b-package/chain/phase45-population-ledger.json \
  --phase47-report artifacts/lane-b-package/chain/phase47-adapter.json \
  --phase46-report artifacts/lane-b-package/chain/phase46-causal-closure.json \
  --phase48-receipt artifacts/lane-b-package/chain/phase48-integration-receipt.json \
  --phase50-report artifacts/lane-b-package/chain/phase50-artifact-chain-validation.json \
  --phase51-report artifacts/lane-b-package/chain/phase51-policy-decision.json \
  --out artifacts/lane-b-package/chain/phase67-evidence-decision-audit.json
```

Accepted status: `PHASE67_CHAIN_VERIFIED`. Rejected status: `PHASE67_CHAIN_REJECTED`. The report itself records all supplied SHA-256 values and per-check details.

## Gaps and limits

- Phase66 currently does not embed its own output receipt hash inside Phase48. Phase67 therefore verifies the Phase66 receipt and its own source set, but does not pretend Phase48 cryptographically attests Phase66.
- Phase50 binds Phase44/45/47/46 but does not include Phase48 receipt hash in its current schema; Phase67 independently checks Phase48's links to Phase47/46.
- This is provenance/consistency validation, not causal proof. A candidate owner path remains a candidate; only repeated confirmed evidence plus human review can support a proposal.
- All checks are read-only. No simulation, runtime edit, commit of runtime, deployment, or automatic repair is authorized.
