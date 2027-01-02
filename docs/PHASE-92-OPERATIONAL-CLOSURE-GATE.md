# Phase92 — Operational Closure Gate

## Purpose

Evaluate whether a release can be presented for final human operational closure after Phase90 release verification and Phase91 post-release stability confirmation.

## Required inputs

- Phase90 verified release report with all checks passing, no findings and complete release target identity.
- Phase91 stability report with exactly three passing windows, no findings, exact Phase90 report hash linkage and matching release/recovery/commit/runtime/build identity.
- Separate, current `AUTHORIZE_OPERATIONAL_CLOSURE` approval with `OPERATIONAL_CLOSURE` scope, exact Phase90/91 hashes and release identity, attestation hash, and approver distinct from the release operator.

## Run

```bash
node --check scripts/phase92-operational-closure-gate.mjs
node scripts/phase92-operational-closure-gate.mjs --self-test
node scripts/phase92-operational-closure-gate.mjs \
  --phase90 artifacts/phase90/release-verification.json \
  --phase91 artifacts/phase91/release-stability-report.json \
  --authorization artifacts/phase92/closure-authorization.json \
  --out artifacts/phase92/closure-report.json
```

Accepted status: `OPERATIONAL_CLOSURE_REVIEW_READY`. Otherwise: `OPERATIONAL_CLOSURE_BLOCKED`.

## Authority boundary

This is an evidence gate, not organizational sign-off. It does not authorize release execution, deploy, roll back, send notifications, mutate runtime or make an operational decision on behalf of the organization. Final closure remains a separate human decision.
