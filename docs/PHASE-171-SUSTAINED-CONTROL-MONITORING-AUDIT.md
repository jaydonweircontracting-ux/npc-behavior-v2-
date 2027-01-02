# Phase 171 — Sustained-Control Monitoring Cadence and Alert Readiness Audit

## Purpose
Verify that sustained controls have an operational monitoring plan, recent independent evidence, and owned escalation paths for failed or missed checks. This audit does not run controls, send alerts or change the plan.

## Required gates
1. Clean, exact-hash-bound Phase170 readiness report.
2. Unique control inventory with owner, distinct reviewer, enabled cadence, alert route and escalation owner.
3. Recent independent passing monitoring evidence for every control.
4. Failed, missed or overdue runs remain open with hash-bound escalation evidence, owner and future due date.
5. Monitoring runs are uniquely identified and linked to registered controls.
6. Two independent reviewers and explicit no-mutation/no-alert/no-execution attestations.

## Run
```bash
node --check scripts/phase171-sustained-control-monitoring-audit.mjs
node scripts/phase171-sustained-control-monitoring-audit.mjs --self-test
node scripts/phase171-sustained-control-monitoring-audit.mjs --readinessReport <phase170-report.json> --monitoringPlan <monitoring-plan.json> --monitoringEvidence <monitoring-evidence.json> --out <report.json>
```

## Results
Pass: `GOVERNANCE_SUSTAINED_CONTROL_MONITORING_VERIFIED_READ_ONLY`.
Block: `GOVERNANCE_SUSTAINED_CONTROL_MONITORING_BLOCKED`.

Negative self-tests cover wrong upstream hash, missing run, unresolved failed run, duplicate run and attempted mutation.
