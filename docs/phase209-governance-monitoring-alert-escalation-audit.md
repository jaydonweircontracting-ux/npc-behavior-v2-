# Phase209 — Governance Continuous Monitoring and Alert Escalation Audit

## Purpose
Verify that governance controls are monitored on schedule, missed monitoring windows are detected, alerts are acknowledged within service levels, escalation chains execute, overdue alerts are escalated, and resolution is independently evidenced.

## Inputs
- Monitoring register: schema version 1, register ID, recent review timestamp, read-only attestation, unique schedules, owners, interval and maximum-gap limits, alert records, and omission counters.
- Observed schedule health: successful observation timestamp, digest-backed evidence, expected/completed/missed windows, and missed-window alert state.
- Alert records: unique alert ID, severity, status, accountable owner, detection timestamp, acknowledgement SLA, resolution SLA, escalation policy reference, ordered escalation events, and resolution reference/digest for resolved alerts.
- Observed alert evidence: acknowledgement timestamp/actor, escalation execution and owner verification, overdue escalation evidence, and independent resolution verifier/digest/timestamp.

A missed monitoring window must have a corresponding alert. Acknowledgements must meet their declared SLA. Escalation events must be uniquely identified and chronologically ordered. Open overdue alerts require recorded escalation. Resolved alerts require digest-matched evidence and a verifier distinct from the alert owner. Missing inventories, stale observations, and mutation are blocked.

## Run
```bash
node --check scripts/phase209-governance-monitoring-alert-escalation-audit.mjs
node scripts/phase209-governance-monitoring-alert-escalation-audit.mjs --self-test
node scripts/phase209-governance-monitoring-alert-escalation-audit.mjs --monitoring <monitoring.json> --observed <observed.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid monitoring, stale observations, missed-window detection, late acknowledgement, missing escalation, self-verified closure, omissions, and mutation.

## Authority boundary
Success is `GOVERNANCE_MONITORING_ESCALATION_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_MONITORING_ESCALATION_BLOCKED`. The audit is read-only and does not alter monitoring schedules, alerts, evidence, production, or runtime state.
