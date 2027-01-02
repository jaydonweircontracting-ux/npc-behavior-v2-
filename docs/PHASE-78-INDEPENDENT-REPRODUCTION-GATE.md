# Phase78 — Independent Clean-Checkout Reproduction Gate

## Purpose

Verify that a separate verifier reproduced the exact post-execution commit/runtime identity and regression matrix from the accepted Phase77 receipt audit. Require a clean checkout, zero untracked/modified files, zero browser errors/rejections, determinism confirmation and hashes for the environment lock, command log and artifact index.

## Run

```bash
node --check scripts/phase78-independent-reproduction-gate.mjs
node scripts/phase78-independent-reproduction-gate.mjs --self-test
node scripts/phase78-independent-reproduction-gate.mjs \
  --phase77-audit artifacts/phase77/execution-receipt-audit.json \
  --reproduction artifacts/phase78/independent-reproduction.json \
  --out artifacts/phase78/reproduction-audit.json
```

Accepted status: `INDEPENDENT_REPRODUCTION_CONFIRMED`.

The independent reproduction JSON must bind the exact Phase77 audit SHA-256; identify the verifier, clean checkout commit, runtime hash and build; list the same regression IDs with passing result/evidence hashes; and include environment-lock, command-log and artifact-index hashes.

## Authority boundary

Phase78 audits supplied evidence only. It does not create the clean checkout, execute simulations, rerun tests, mutate runtime, commit, merge or deploy. A passing report is a verification receipt, not a deployment authorization.
