# Phase84 — Drift Alert Policy and Escalation Controls

## Purpose

Convert a validated Phase83 incident ledger into a deterministic alert plan. Define severity, human escalation, deduplication and cooldown without transmitting notifications or taking operational action.

## Policy

- **Critical:** any recorded live deployment drift. Prepare an immediate human-review alert.
- **High:** incomplete or invalid incident evidence. Prepare an evidence-gap alert so an operator can restore trustworthy monitoring.
- **Info:** stable observations only. No alert.
- Deduplicate by a SHA-256 fingerprint of incident class, baseline identity, report IDs and failed checks. A prior delivery suppresses an identical alert during the default 30-minute cooldown.
- Suppression requires explicit delivery-history evidence with matching fingerprint, `sent: true` and a valid `sentAt`. A prepared plan is never treated as sent.
- A changed baseline, new report ID or changed failed-check set changes the fingerprint and is not silently hidden by an older alert.

## Inputs and run

Phase83 ledger JSON plus optional delivery-history JSON shaped as `{ "deliveries": [{ "fingerprint": "...", "sent": true, "sentAt": "ISO-8601" }] }`.

```bash
node --check scripts/phase84-drift-alert-policy.mjs
node scripts/phase84-drift-alert-policy.mjs --self-test
node scripts/phase84-drift-alert-policy.mjs \
  --ledger artifacts/phase83/incident-ledger.json \
  --out artifacts/phase84/alert-plan.json \
  --delivery-history artifacts/phase84/delivery-history.json
```

Statuses: `ALERT_PLAN_READY`, `ALERT_SUPPRESSED_DEDUPLICATED`, `NO_ALERT_REQUIRED`, or `ALERT_POLICY_INPUT_REJECTED`. Exit code 2 indicates rejected input. The output contains a prepared human notification plan only.

## Authority boundary

Phase84 does not send email, SMS, push notifications or chat messages; create incident tickets; contact production endpoints; authorize rollback; deploy; roll back; mutate runtime; commit or merge. A separate authorized delivery integration and human incident process are required for real notifications and response.
