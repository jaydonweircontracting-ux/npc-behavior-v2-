# Phase 172 — Monitoring Incident, Escalation and Governance Drift Audit

## Purpose
Audit the incident trail created by failed, missed or overdue sustained-control monitoring runs, verify timely evidence-backed escalation, and detect drift in control ownership, monitoring cadence, alert routes and escalation ownership. This phase verifies evidence only; it does not send alerts, mutate registers or plans, or execute recovery or production actions.

## Required gates
1. Exact SHA-256 binding to a clean Phase171 sustained-control monitoring report and to the baseline/current control plans.
2. Every failed, missed or overdue monitoring run maps to exactly one uniquely identified incident.
3. Each incident has a control/run link, severity, accountable owner, distinct escalation recipient, detection evidence, response deadline, and hash-bound escalation proof within the declared escalation window.
4. Open incidents remain owned, escalated and scheduled for a future review.
5. Closed incidents have a resolution summary, hash-bound evidence and an independent attested reviewer distinct from the incident owner.
6. Control ownership, cadence, alert-route and escalation-owner changes are detected. Every detected change requires a rationale, approval evidence and two distinct independent attested approvers. Unapproved drift blocks.
7. Monitoring run IDs, incident IDs and run-to-incident links are unique and valid.
8. At least two independent reviewers attest to a recent read-only review; no register/plan mutation, alerts, notifications, execution, production writes or runtime mutation.

## Run
```bash
node --check scripts/phase172-monitoring-incident-drift-audit.mjs
node scripts/phase172-monitoring-incident-drift-audit.mjs --self-test
node scripts/phase172-monitoring-incident-drift-audit.mjs --monitoringReport artifacts/phase171/sustained-control-monitoring-report.json --baselinePlan artifacts/phase171/baseline-monitoring-plan.json --currentPlan artifacts/phase172/current-monitoring-plan.json --incidentEvidence artifacts/phase172/monitoring-incidents-and-drift.json --out artifacts/phase172/monitoring-incident-drift-report.json
```

## Result
A clean audit returns `GOVERNANCE_MONITORING_INCIDENT_DRIFT_VERIFIED_READ_ONLY`. Any failed gate returns `GOVERNANCE_MONITORING_INCIDENT_DRIFT_BLOCKED` and a non-zero exit code.

## Negative tests
The self-test blocks a wrong Phase171 hash, a failed run without an incident, late escalation, duplicate incident IDs, unapproved control drift, a closed incident without independent resolution evidence, and attempted mutation.
