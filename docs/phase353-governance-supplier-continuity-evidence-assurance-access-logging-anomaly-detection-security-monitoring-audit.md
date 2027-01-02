# Phase 353 — Supplier Continuity Evidence Assurance: Access Logging, Anomaly Detection, and Security Monitoring

## Purpose

Audit the metadata for security logging and monitoring controls protecting supplier-continuity evidence. The checks cover log-source coverage and ownership, ingestion freshness, time synchronization, retention, integrity monitoring, detection rules, alert triage, escalation, and monitoring tests.

This is a read-only register audit. It does not connect to a SIEM, inspect raw event streams, independently validate alert logic, or confirm actual log completeness.

## Inputs

JSON object with optional arrays:

- `logSources[]`: `id`, `system`, `eventTypes`, `owner`, `destination`, `enabled`, `timeSyncSource`, `clockDriftSeconds`, `retentionDays`, `lastIngestAt`, `integrityMonitoring`.
- `monitoringRules[]`: `id`, `name`, `purpose`, `severity`, `threshold`, `owner`, `enabled`, `sourceId`, `responseRunbookRef`.
- `securityAlerts[]`: `id`, `ruleId`, `detectedAt`, `assignedTo`, `status`, `dueAt`, `resolutionRef`, `escalationRequired`, `escalationRef`.
- `monitoringTests[]`: `id`, `ruleId`, `testedAt`, `method`, `result`, `remediationRef`.

Dates should be ISO-8601. Evidence references should resolve to authoritative logging, alerting, incident, test or remediation records.

## Checks

- Unique source, rule, alert and test identifiers.
- Expected event types, system owner, destination and enabled logging.
- Time synchronization metadata and clock drift; five-minute drift is flagged as a blocker.
- Positive retention period, ingestion freshness and log-integrity monitoring.
- Detection-rule purpose, severity, threshold, owner, source linkage and response runbook.
- Alert ownership, status, response due date, resolution evidence and required escalation.
- Monitoring test method, result and remediation linkage for failed tests.

## Run

```sh
node scripts/phase353-governance-supplier-continuity-evidence-assurance-access-logging-anomaly-detection-security-monitoring-audit.mjs --input register.json
node scripts/phase353-governance-supplier-continuity-evidence-assurance-access-logging-anomaly-detection-security-monitoring-audit.mjs --input register.json --output report.json
node scripts/phase353-governance-supplier-continuity-evidence-assurance-access-logging-anomaly-detection-security-monitoring-audit.mjs --self-test
```

## Results and exit codes

- `PASS`: no findings from implemented metadata checks.
- `REVIEW`: coverage, ownership or evidence details need human attention.
- `BLOCKED`: a blocker exists, such as stale ingestion, disabled monitoring, overdue alert or unremediated failed test.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED.

## Limitations

The 24-hour ingestion and five-minute clock-drift thresholds are generic screening defaults, not universal compliance requirements. Tune them to documented service levels and threat models. A register entry cannot prove that logs are complete, tamper-resistant, correctly parsed or actively monitored. Confirm these properties using controlled tests and authoritative monitoring platforms.
