# Phase77 — Bounded Execution Receipt Audit

## Purpose

Independently inspect a claimed execution receipt against the exact Phase76 permit. This is a post-action evidence gate: it verifies patch identity, changed-file allowlist, execution window, regression evidence, execution log hash, served build identity, browser errors, rollback evidence and stop-condition status.

## Inputs

- Phase76 receipt with status `BOUNDED_EXECUTION_PERMIT_READY`.
- Execution receipt binding the exact Phase76 receipt SHA-256 and exact patch SHA-256.
- Exact changed-file list, before/after commit identities, post-runtime hash, executor/environment and timestamps.
- At least two passing regression results, each with an evidence SHA-256.
- Execution log hash, after-file hashes, rollback evidence hash and explicit zero unexpected files/errors/rejections.

## Run

```bash
node --check scripts/phase77-execution-receipt-audit.mjs
node scripts/phase77-execution-receipt-audit.mjs --self-test
node scripts/phase77-execution-receipt-audit.mjs \
  --permit artifacts/phase76/bounded-execution-permit.json \
  --execution artifacts/phase77/execution-receipt.json \
  --out artifacts/phase77/execution-receipt-audit.json
```

Accepted status: `BOUNDED_EXECUTION_RECEIPT_AUDITED`.

## Authority boundary

Phase77 audits supplied evidence only. It does not run the patch, replay tests, mutate runtime, commit, merge, deploy or independently prove that the supplied logs are truthful. A passing receipt is not a substitute for a fresh clean-checkout reproduction by an independent verifier.
