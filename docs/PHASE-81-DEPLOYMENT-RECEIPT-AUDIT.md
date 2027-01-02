# Phase81 — Deployment Receipt Audit

## Purpose

Audit a claimed deployment against the exact Phase80 release-readiness decision and a separate, time-bounded deployment authorization. Verify workflow provenance, candidate identity, served commit/runtime/build, post-deployment health, smoke evidence and rollback availability.

## Inputs

- Phase80 decision with status `RELEASE_CANDIDATE_READY_FOR_SEPARATE_DEPLOYMENT_REVIEW`.
- Separate authorization with `decision: "AUTHORIZE_DEPLOYMENT"`, explicit owner, current expiry, exact Phase80 decision hash and candidate commit.
- Deployment receipt with exact candidate identity, workflow run ID/URL, execution timestamps, environment and executor.
- Served commit/runtime/build identity verified against the candidate.
- Zero page errors and unhandled rejections, passing smoke tests, rollback availability, and hashes for workflow log, served artifact, smoke evidence and monitoring evidence.

## Run

```bash
node --check scripts/phase81-deployment-receipt-audit.mjs
node scripts/phase81-deployment-receipt-audit.mjs --self-test
node scripts/phase81-deployment-receipt-audit.mjs \
  --phase80-decision artifacts/phase80/release-readiness.json \
  --authorization artifacts/phase81/deployment-authorization.json \
  --deployment artifacts/phase81/deployment-receipt.json \
  --out artifacts/phase81/deployment-audit.json
```

Accepted status: `DEPLOYMENT_RECEIPT_AUDITED`.

## Authority boundary

Phase81 inspects supplied evidence only. It does not query Pages, trigger workflows, deploy, roll back, mutate runtime, commit or merge. A passing audit is not a substitute for independently checking the actual serving endpoint.
