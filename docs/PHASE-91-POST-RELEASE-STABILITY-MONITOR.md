# Phase91 — Post-Release Stability and Operational Closure

## Purpose

Evaluate a supplied three-window post-release stability campaign against the exact Phase90 verified release report. Confirm that production continues serving the intended commit/runtime/build and remains healthy over immediate, short and extended windows.

## Inputs

- Phase90 report with `RELEASE_EXECUTION_AND_SERVED_PRODUCTION_VERIFIED`, all checks passing, no findings, read-only authority boundary and complete release/recovery target identity.
- Exactly three chronological observations: `immediate`, `short`, `extended`.
- Each observation must bind to the same release and recovery IDs, production environment and exact target identity; include timestamp/freshness limit, endpoint availability, zero page errors/unhandled rejections/crashes, at least three passing smoke tests and probe/served-artifact/monitoring evidence hashes.

## Run

```bash
node --check scripts/phase91-post-release-stability-monitor.mjs
node scripts/phase91-post-release-stability-monitor.mjs --self-test
node scripts/phase91-post-release-stability-monitor.mjs \
  --phase90 artifacts/phase90/release-verification.json \
  --observations artifacts/phase91/release-stability-observations.json \
  --out artifacts/phase91/release-stability-report.json
```

Accepted status: `POST_RELEASE_STABILITY_CONFIRMED`. Otherwise: `POST_RELEASE_STABILITY_NOT_CONFIRMED`.

## Closure boundary

This is a supplied-evidence evaluator, not a live monitor. It does not poll production, deploy, roll back, send notifications, mutate runtime or declare organizational sign-off. Operational closure remains a separate human decision.
