# Phase249 — Governance Monitoring Evidence Retention, Freshness and Coverage Gap Audit

## Purpose
Read-only assessment of monitoring evidence registration, retention assertion, digest shape, freshness, expiry, approved retention class, and required-evidence coverage.

## Input registers
Each register requires `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.
- Controls: `id`, optional `evidenceRequired`.
- Evidence: `id`, `controlId`, `capturedAt`, `sourceRef`, 64-character hexadecimal `sha256`, `retained`, optional `retentionClass` and `expiresAt`.
- Policy: optional `maximumAgeDays`, `allowedRetentionClasses`.

## Run
```sh
node scripts/phase249-governance-monitoring-evidence-retention-audit.mjs --self-test
node scripts/phase249-governance-monitoring-evidence-retention-audit.mjs --controls governance/phase249-controls.json --evidence governance/phase249-evidence.json --policy governance/phase249-policy.json --now 2027-01-01T12:00:00Z --out reports/phase249-audit.json
```
Exit codes: 0 no blockers, 2 blocked audit, 1 input/execution error. Paths restricted to repository.

## Assurance boundary
The utility checks supplied metadata and assertions; it does not inspect archival storage, recompute external object digests, or enforce retention controls. Verify underlying storage and provenance independently; run syntax checks, self-tests, review, and deployment separately.
