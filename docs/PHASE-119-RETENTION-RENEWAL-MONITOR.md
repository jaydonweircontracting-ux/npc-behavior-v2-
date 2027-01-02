# Phase119 — Retention Expiry and Renewal-Readiness Monitor

## Purpose
Read-only monitoring of the accepted Phase118 continuity checkpoint and Phase111 retention manifest. Classifies whether the retention end date is outside, inside, or past a configurable renewal-review window. It does not renew, delete, overwrite, or mutate anything.

## Run
```bash
node --check scripts/phase119-retention-renewal-monitor.mjs
node scripts/phase119-retention-renewal-monitor.mjs --self-test
node scripts/phase119-retention-renewal-monitor.mjs --checkpointReport artifacts/phase118/checkpoint-report.json --manifest artifacts/phase111/retention-manifest.json --out artifacts/phase119/renewal-monitor-report.json --renewalWindowDays 90
```

## Outcomes
- `WITHIN_RETENTION_WINDOW`: no renewal-review threshold reached.
- `RENEWAL_REVIEW_DUE`: retention end date is within the configured review window.
- `EXPIRED`: retention end date is past.
- `GOVERNANCE_RETENTION_RENEWAL_MONITOR_BLOCKED`: source checkpoint, manifest, or integrity requirements failed.

The monitor reports a status only. Renewal requires a separately authorized process. Audit-only; no recovery execution, archive mutation, deletion, production write, or runtime change.
