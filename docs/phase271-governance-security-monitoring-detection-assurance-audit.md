# Phase271 — Governance Security Monitoring, Alert Coverage, Detection Engineering and Response-Time Assurance Audit

## Purpose

Provide a read-only audit of a supplied security-monitoring evidence register. The audit evaluates declared monitoring coverage, detection ownership and scope, source-health freshness, test evidence and cadence, alert handling, response-time targets, suppression governance, and overdue detection-engineering actions.

This tool does not connect to production monitoring platforms, execute detections, alter alert rules, or make changes to the game runtime.

## Run

```sh
node scripts/phase271-governance-security-monitoring-detection-assurance-audit.mjs --self-test
node scripts/phase271-governance-security-monitoring-detection-assurance-audit.mjs --input <register.json>
node scripts/phase271-governance-security-monitoring-detection-assurance-audit.mjs --input <register.json> --output <report.json>
```

Input and output paths must resolve inside the repository root. Exit codes: 0 for PASS, 1 for a completed audit with BLOCKED findings, and 2 for usage, path, or parsing errors.

## Register structure

The JSON root may contain:

- `sourceFreshnessDays` (optional; defaults to 2)
- `openAlertAgeDays` (optional; defaults to 7)
- `assets[]`: `id`, `criticality`, `monitoringRequired`, `owner`
- `detections[]`: `id`, `owner`, `assetIds[]`, `severity`, `routingDestination`, `thresholdRationale`, `lastSourceHealthAt`, optional `testCadenceDays` (defaults to 90)
- `tests[]`: `detectionId`, `testedAt`, `outcome` (must be `pass`), `evidenceRef`
- `alerts[]`: `id`, `createdAt`, optional `acknowledgedAt`, `triagedAt`, `status`, and `resolutionEvidenceRef`
- `responseSlas[]`: `alertId`, `acknowledgementMinutes`, `triageMinutes`
- `suppressions[]`: `id`, `owner`, `approver`, `approvedAt`, `expiresAt`
- `correctiveActions[]`: `id`, `status`, `dueAt`, and `effectivenessEvidenceRef` when closed

Timestamps must be parseable date/time strings. Evidence references are identifiers supplied by the register; the script does not retrieve or validate external evidence contents.

## Checks

The audit flags missing or duplicate asset and detection identifiers, critical assets without explicit monitoring coverage, missing accountable owners, detection rules with missing or unknown asset scope, incomplete severity/routing, undocumented threshold rationale, stale or absent source-health evidence, missing/failed/overdue detection tests, aging open alerts, invalid alert chronology, missing closure evidence, unknown or invalid SLA targets, recorded acknowledgement/triage SLA breaches, incomplete response timestamps, unapproved or expired suppressions, and overdue or ineffectively closed corrective actions.

A result is BLOCKED when at least one critical or high-severity finding exists. Medium-severity findings remain visible in the report but do not independently block the result.

## Output and assurance boundary

The report includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation time, record counts, severity counts, and issue records with stable codes and optional references. PASS means only that the supplied register passed these programmed structural and timestamp checks. It does not establish that monitoring is complete in reality, evidence is authentic, alerts are correctly configured, or response operations are effective.

The self-test exercises one clean fixture and one deliberately incomplete negative fixture. A self-test result must be run and observed separately; committing this file does not imply that tests, production monitoring checks, independent review, or deployment have occurred.
