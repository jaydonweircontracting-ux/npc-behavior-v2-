# Phase84 — Drift Alert Policy

## Purpose

Derive a deduplicated, human-review alert plan from a validated Phase83 incident ledger. The policy distinguishes stable deployment, confirmed drift and incomplete evidence, and applies a configurable cooldown to previously recorded deliveries.

## Run

```bash
node --check scripts/phase84-drift-alert-policy.mjs
node scripts/phase84-drift-alert-policy.mjs --self-test
node scripts/phase84-drift-alert-policy.mjs --ledger artifacts/phase83/incident-ledger.json --out artifacts/phase84/alert-plan.json --delivery-history artifacts/phase84/delivery-history.json --cooldown-minutes 30
```

Accepted statuses: `ALERT_PLAN_READY`, `ALERT_SUPPRESSED_DEDUPLICATED`, or `NO_ALERT_REQUIRED`. Invalid Phase83 evidence is rejected.

## Authority boundary

Phase84 prepares an alert plan only. It does not send a notification, create an incident ticket, roll back, deploy, or mutate runtime. A human must review the plan and use a separately authorized incident-response process.
