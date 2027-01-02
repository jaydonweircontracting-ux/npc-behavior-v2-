# Phase82 — Live Deployment Identity and Drift Watch

## Purpose

Compare supplied, timestamped live-probe observations against the exact served commit/runtime/build identity in a Phase81 deployment audit. Detect identity drift, stale observations, endpoint failures, browser errors, smoke-test failures, missing rollback readiness and incomplete evidence provenance.

## Inputs

- Phase81 audit JSON with status `DEPLOYMENT_RECEIPT_AUDITED`, audit-only authority boundary, complete source hashes and served deployment identity.
- Probe bundle JSON, either an array or `{ "probes": [...] }`.
- Each probe includes a unique `probeId`, `observedAt`, endpoint availability and HTTP status, served commit/runtime/build identity plus `identityVerified: true`, page errors, unhandled rejections, crash state, smoke result and evidence SHA-256, rollback availability/commit/artifact SHA-256, source label and raw evidence SHA-256.
- Default maximum observation age is 15 minutes; future clock skew is limited to 60 seconds. Override age with `--max-age-minutes`.

## Run

```bash
node --check scripts/phase82-live-deployment-drift-watch.mjs
node scripts/phase82-live-deployment-drift-watch.mjs --self-test
node scripts/phase82-live-deployment-drift-watch.mjs \
  --phase81-audit artifacts/phase81/deployment-audit.json \
  --probes artifacts/phase82/live-probes.json \
  --out artifacts/phase82/drift-watch.json
```

Stable status: `LIVE_DEPLOYMENT_IDENTITY_STABLE`.
Failure/drift status: `LIVE_DEPLOYMENT_DRIFT_DETECTED` (non-zero exit).

## Interpretation and operating cadence

Run the probe collector independently at the desired cadence and retain its raw evidence. A single run of this script evaluates only the supplied observations; it is not a scheduler, does not itself contact GitHub Pages or another serving endpoint, and cannot claim continuous monitoring. Use frequent probes and preserve each report to build an auditable timeline. Any failed check should trigger human investigation; rollback remains a separate, explicitly authorized operation.

## Authority boundary

Phase82 is read-only. It does not perform live probes, schedule jobs, send alerts, deploy, roll back, mutate runtime, commit or merge. It reports the supplied evidence and never authorizes deployment or rollback.
