# Phase90 — Release Execution Receipt and Served Production Verification

## Purpose

Audit a separately authorized production release against the exact Phase89 re-entry gate and verify that the expected commit/runtime/build is served after deployment.

## Inputs

- Phase89 report with `RELEASE_REENTRY_REVIEW_READY`.
- Separate `AUTHORIZE_RELEASE_EXECUTION` authorization with `PRODUCTION_RELEASE` scope, exact gate hash and target identity, release ID, release artifact hash, authorizer, attestation hash and a validity window no longer than 24 hours.
- Deployment receipt bound to gate/recovery/release IDs and pipeline run, operator, success flag, timestamps, deployment log, release artifact and operator attestation hashes.
- Fresh served-production observation bound to the same release/recovery/pipeline IDs, exact target identity, endpoint health, zero browser errors/rejections/crashes, at least three passing smoke checks and probe/served-artifact/monitoring evidence hashes.

## Run

```bash
node --check scripts/phase90-release-execution-verifier.mjs
node scripts/phase90-release-execution-verifier.mjs --self-test
node scripts/phase90-release-execution-verifier.mjs \
  --gate artifacts/phase89/reentry-gate.json \
  --authorization artifacts/phase90/release-authorization.json \
  --receipt artifacts/phase90/release-receipt.json \
  --observation artifacts/phase90/served-production-observation.json \
  --out artifacts/phase90/release-verification.json
```

Accepted status: `RELEASE_EXECUTION_AND_SERVED_PRODUCTION_VERIFIED`. Otherwise: `RELEASE_EXECUTION_VERIFICATION_REJECTED`.

## Authority boundary

Phase90 audits supplied evidence only. It does not authorize, execute or initiate a release, deploy, roll back, contact production, send notifications or mutate runtime.
