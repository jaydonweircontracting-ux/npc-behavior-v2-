# Phase93 — Final Operational Closure Receipt

## Purpose

Verify the complete Phase90 release execution, Phase91 stability and Phase92 operational closure chain before preparing a final operational sign-off receipt.

## Required inputs

- Phase90 verified release report with all checks passing and complete release identity.
- Phase91 three-window stability report bound to the exact Phase90 report hash.
- Phase92 operational closure report bound to the exact Phase90 and Phase91 hashes, with all checks passing and an exposed operational approver.
- Separate current `AUTHORIZE_FINAL_OPERATIONAL_SIGNOFF` authorization, bound to the Phase90–92 hashes and release identity. The final approver must differ from both the release operator and Phase92 operational approver.

## Run

```bash
node --check scripts/phase93-final-operational-closure-receipt.mjs
node scripts/phase93-final-operational-closure-receipt.mjs --self-test
node scripts/phase93-final-operational-closure-receipt.mjs \
  --phase90 artifacts/phase90/release-verification.json \
  --phase91 artifacts/phase91/release-stability-report.json \
  --phase92 artifacts/phase92/closure-report.json \
  --authorization artifacts/phase93/final-signoff-authorization.json \
  --out artifacts/phase93/final-closure-receipt.json
```

Accepted status: `FINAL_OPERATIONAL_CLOSURE_READY`. Otherwise: `FINAL_OPERATIONAL_CLOSURE_BLOCKED`.

## Authority boundary

The script verifies authorization evidence and prepares a receipt. It does not execute organizational sign-off, create an archive, deploy, roll back, send notifications or mutate runtime. The authorized human remains responsible for the actual sign-off.
