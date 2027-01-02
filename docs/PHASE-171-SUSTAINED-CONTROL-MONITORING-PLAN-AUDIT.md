# Phase 171 — Sustained-Control Monitoring Plan Audit

## Purpose
Verify that sustained corrective-action controls have a complete monitoring schedule, responsible primary and backup owners, and tested escalation paths. This phase audits the proposed plan only; it does not activate it or send notifications.

## Required gates
1. Exact SHA-256 binding to a clean Phase170 closure-readiness report.
2. Reconciled, uniquely identified control inventory.
3. Every control has a valid cadence, recent completion, future due date and uniquely identified upcoming monitoring event.
4. High/critical controls have cadence no longer than 30 days, an attested backup owner and hash-bound escalation evidence.
5. Missed-check and failed-control escalation paths are defined and tested with evidence.
6. Two distinct independent reviewers and a current approval record.
7. Explicit no-activation, no-control-change, no-notification and no-execution attestations.

## Run
```bash
node --check scripts/phase171-sustained-control-monitoring-plan-audit.mjs
node scripts/phase171-sustained-control-monitoring-plan-audit.mjs --self-test
node scripts/phase171-sustained-control-monitoring-plan-audit.mjs --readinessReport <phase170-report.json> --monitoringPlan <monitoring-plan.json> --out <report.json>
```

## Results
Pass: `GOVERNANCE_SUSTAINED_CONTROL_MONITORING_PLAN_VERIFIED_READ_ONLY`.
Block: `GOVERNANCE_SUSTAINED_CONTROL_MONITORING_PLAN_BLOCKED`.

Negative tests cover a wrong upstream hash, missing backup owner, invalid monitoring cadence and attempted plan activation.
