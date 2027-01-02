# Phase83 — Drift Incident Evidence Ledger

## Purpose

Turn a chronological bundle of Phase82 drift-watch reports into a durable incident evidence ledger. Preserve each report's identity, timestamp, source and failed checks; identify drift observations and evidence gaps; classify whether human investigation is required.

## Input

A JSON object with a `reports` array. Each entry contains a unique `reportId`, `observedAt`, `source`, a SHA-256 `reportSha256` for the original Phase82 report, and the parsed `report` object. Reports must be chronological and carry the Phase82 read-only authority marker.

## Run

```bash
node --check scripts/phase83-drift-incident-evidence-ledger.mjs
node scripts/phase83-drift-incident-evidence-ledger.mjs --self-test
node scripts/phase83-drift-incident-evidence-ledger.mjs \
  --reports artifacts/phase83/phase82-report-bundle.json \
  --out artifacts/phase83/incident-ledger.json
```

Statuses: `NO_DRIFT_INCIDENT_OBSERVED`, `DRIFT_INCIDENT_RECORDED`, or `INCIDENT_EVIDENCE_INCOMPLETE`. Any drift observation requires human investigation; invalid or incomplete evidence is separately escalated as an evidence gap.

## Authority boundary

Phase83 only evaluates supplied reports. It does not contact endpoints, send notifications, create tickets, authorize rollback, deploy, roll back, mutate runtime, commit or merge. Human incident response and any rollback remain separate controlled actions.
