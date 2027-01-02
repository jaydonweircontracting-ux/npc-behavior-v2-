# Phase248 — Governance Post-Closure Monitoring Signal Coverage, Alert Quality and Response Traceability Audit

## Purpose
Read-only assessment of required monitoring signals, alert integrity, critical-alert acknowledgement, response ownership, and resolution evidence.

## Input registers
Each register requires `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.
- Controls: `id`, optional `monitoringRequired`.
- Signals: `id`, `controlId`, `observedAt`, `sourceRef`, `state` (healthy/degraded/failed/unknown).
- Alerts: `id`, `signalId`, `severity` (info/warning/critical), `createdAt`, `deduplicationKey`.
- Responses: `id`, `alertId`, `ownerId`, `acknowledgedAt`, `status` (acknowledged/investigating/resolved/dismissed); resolved responses also require `resolutionRef` and `resolvedAt`.
- Policy: optional `requireResponseForCritical`, `requireSingleActiveResponse`, `acknowledgementSlaMinutes`.

## Run
```sh
node scripts/phase248-governance-post-closure-monitoring-audit.mjs --self-test
node scripts/phase248-governance-post-closure-monitoring-audit.mjs --controls governance/phase248-controls.json --signals governance/phase248-signals.json --alerts governance/phase248-alerts.json --responses governance/phase248-responses.json --policy governance/phase248-policy.json --now 2027-01-01T12:00:00Z --out reports/phase248-audit.json
```
Exit codes: 0 no blockers, 2 blocked audit, 1 input/execution error. Paths restricted to repository.

## Assurance boundary
The audit evaluates supplied monitoring registers only. It does not query live telemetry, deliver alerts, validate deduplication in a provider, or execute response workflows. Verify source provenance and independently run syntax checks, self-tests, review, and deployment.
