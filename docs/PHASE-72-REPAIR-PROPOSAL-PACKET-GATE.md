# Phase72 — Repair Proposal Packet Gate

## Purpose

Prepare a proposal-only handoff after Phase71 proves original/relocated replay equivalence and Phase51 contains an explicit human approval. Re-hash the exact Phase46 and Phase50 reports and bind them to the Phase51 decision.

## Run

```bash
node --check scripts/phase72-repair-proposal-packet-gate.mjs
node scripts/phase72-repair-proposal-packet-gate.mjs --self-test
node scripts/phase72-repair-proposal-packet-gate.mjs \
  --phase71-report artifacts/lane-b-package-relocated/chain/phase71-relocation-equivalence.json \
  --phase51-report artifacts/lane-b-package/chain/phase51-policy-decision.json \
  --phase46-report artifacts/lane-b-package/chain/phase46-causal-closure.json \
  --phase50-report artifacts/lane-b-package/chain/phase50-artifact-chain-validation.json \
  --out artifacts/lane-b-package-relocated/chain/phase72-proposal-packet.json
```

Accepted status: `REPAIR_PROPOSAL_PACKET_READY`. The gate requires a successful Phase71 report, the exact Phase51 report hash carried by both Phase69 replays, explicit approval, a named reviewer, review timestamp, bounded scope, complete rationale/rollback/owner review checklist, and exact Phase46/50 hashes.

## Authority boundary

The output authorizes proposal preparation and independent review only. It does not authorize runtime changes, commits, merges, RNG/scheduler changes or deployment. No repair is applied automatically.
