# Phase88 — Post-Recovery Stability Monitor

## Purpose

Evaluate three supplied post-recovery observations—immediate, short and extended—to confirm that the Phase87-verified rollback target remains served and healthy over a monitoring window.

## Inputs and run

Phase87 report with `RECOVERY_EXECUTION_AND_POST_RECOVERY_VERIFIED`, plus exactly three chronological observations. Each observation includes a unique ID, window, timestamp/freshness limit, complete non-empty expected rollback commit/runtime/build identity matched by every observation, endpoint and browser health, at least three passing smoke checks and evidence hashes for probe bundle, served artifact and monitoring capture.

```bash
node --check scripts/phase88-post-recovery-stability-monitor.mjs
node scripts/phase88-post-recovery-stability-monitor.mjs --self-test
node scripts/phase88-post-recovery-stability-monitor.mjs \
  --phase87 artifacts/phase87/recovery-verification.json \
  --observations artifacts/phase88/stability-observations.json \
  --out artifacts/phase88/stability-report.json
```

Accepted status: `POST_RECOVERY_STABILITY_CONFIRMED`. Otherwise: `POST_RECOVERY_STABILITY_NOT_CONFIRMED`.

## Authority boundary

Phase88 evaluates supplied evidence only. It does not perform live probes, send alerts, recover, roll back, deploy, mutate runtime, commit or merge.
