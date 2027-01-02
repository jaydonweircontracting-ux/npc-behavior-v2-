# Phase120 — Retention Renewal Review Handoff

## Purpose
Validate a human review handoff using Phase119's retention monitor. The gate confirms that the review record matches the monitored policy and renewal state, assigns distinct owner and independent-reviewer roles, and prohibits any renewal or archive action by this verifier.

## Run
```bash
node --check scripts/phase120-retention-renewal-handoff.mjs
node scripts/phase120-retention-renewal-handoff.mjs --self-test
node scripts/phase120-retention-renewal-handoff.mjs --monitorReport artifacts/phase119/renewal-monitor-report.json --handoff artifacts/phase120/renewal-handoff.json --out artifacts/phase120/handoff-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RETENTION_RENEWAL_HANDOFF_READY` or `GOVERNANCE_RETENTION_RENEWAL_HANDOFF_BLOCKED`. Readiness means a human review handoff is internally consistent; it does not approve a renewal, change retention policy, or authorize archive mutation, deletion, production writes, or runtime changes.
