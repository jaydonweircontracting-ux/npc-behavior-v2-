# Phase83 — Drift Incident Evidence Ledger

## Purpose

Verify the integrity and continuity of Phase82 reports before building an incident ledger. Preserve report identities, timestamps, baseline deployment identity, sources and failed checks. Detect drift observations and evidence gaps without making operational changes.

## Input contract

A JSON object with a `reports` array. Each entry contains:
- Unique `reportId`, chronological `observedAt`, and non-empty `source`.
- Parsed Phase82 `report` object.
- `reportSha256`: SHA-256 of the exact Phase82 JSON report bytes. Phase82 writes two-space JSON followed by one newline; the ledger recomputes that canonical byte sequence and rejects mismatches.
- The Phase82 report must have a recognized status, read-only authority marker, complete baseline commit/runtime/build identity, and valid Phase81/probe-bundle source hashes.

All reports in one bundle must refer to the same audited baseline. Duplicate IDs, out-of-order timestamps, altered report hashes, missing provenance, unknown statuses or baseline disagreement produce `INCIDENT_EVIDENCE_INCOMPLETE`.

## Run

```bash
node --check scripts/phase83-drift-incident-evidence-ledger.mjs
node scripts/phase83-drift-incident-evidence-ledger.mjs --self-test
node scripts/phase83-drift-incident-evidence-ledger.mjs \
  --reports artifacts/phase83/phase82-report-bundle.json \
  --out artifacts/phase83/incident-ledger.json
```

Statuses: `NO_DRIFT_INCIDENT_OBSERVED`, `DRIFT_INCIDENT_RECORDED`, or `INCIDENT_EVIDENCE_INCOMPLETE`. Any drift observation requires human investigation; invalid evidence is separately escalated as an evidence gap.

## Self-test coverage

Valid stable report, valid drift report, report-hash tampering, duplicate report IDs and baseline identity disagreement.

## Authority boundary

Phase83 evaluates supplied reports only. It does not contact endpoints, send notifications, create tickets, authorize rollback, deploy, roll back, mutate runtime, commit or merge.
