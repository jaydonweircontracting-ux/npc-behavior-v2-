# Phase71 — Relocation Replay Equivalence Gate

## Purpose

Compare two successful Phase69 replay reports: one from the original frozen package root and one from a Phase70-relocated package root. The gate checks the same original Phase67 hash, all ten role/path/byte/hash entries, the same replay check set and outcomes, and consistent Phase51 decision boundaries.

## Run

```bash
node --check scripts/phase71-relocation-replay-equivalence.mjs
node scripts/phase71-relocation-replay-equivalence.mjs --self-test
node scripts/phase71-relocation-replay-equivalence.mjs \
  --original artifacts/lane-b-package/chain/phase69-independent-replay.json \
  --relocated artifacts/lane-b-package-relocated/chain/phase69-independent-replay.json \
  --out artifacts/lane-b-package-relocated/chain/phase71-relocation-equivalence.json
```

Accepted status: `PHASE71_RELOCATION_REPLAY_EQUIVALENT`. Any missing evidence role, changed bytes, changed check set/outcome, or different original Phase67 identity rejects the comparison.

## Limits and safety

This is a reproducibility/portability comparison, not new causal evidence. It does not rerun or fabricate the Phase51 human-review input. Read-only against both replay reports; no runtime mutation, repair or deployment.
