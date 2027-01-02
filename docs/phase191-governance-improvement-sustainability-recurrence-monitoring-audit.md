# Phase191 — Governance Improvement Sustainability and Recurrence Monitoring Audit

## Purpose
Verify that improvements remain effective beyond the initial outcome measurement window, detect benefit decay, and ensure recurring regressions are owned and escalated. This phase audits monitoring evidence only and cannot change controls or perform remediation.

## Inputs
Requires Phase190 status `GOVERNANCE_IMPROVEMENT_OUTCOME_BENEFITS_VERIFIED_READ_ONLY`, no findings, and a positive `outcomesChecked` count. The sustainability register binds the exact Phase190 report SHA-256, is reviewed within 30 days, and attests to read-only operation.

The `benefitWatches` manifest contains exactly one record per Phase190 outcome. Each watch links execution/action IDs, benefit owner, executor, independent monitor, a monitoring horizon, and at least two strictly ordered, hash-bound checkpoints. Every checkpoint records retained benefit as a percentage; all checkpoints must remain above the declared floor. Recurrence events require evidence, an owner, and a valid status. Every open recurrence must have a matching evidence-backed escalation. A `SUSTAINED` declaration is accepted only with no open recurrence and all checkpoints above the floor.

## Run
```bash
node --check scripts/phase191-governance-improvement-sustainability-recurrence-monitoring-audit.mjs
node scripts/phase191-governance-improvement-sustainability-recurrence-monitoring-audit.mjs --self-test
node scripts/phase191-governance-improvement-sustainability-recurrence-monitoring-audit.mjs --phase190Report <phase190-report.json> --sustainabilityRegister <watches.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover a valid sustained benefit, wrong source hash, benefit decay, an open un-escalated recurrence, monitor/owner overlap, and attempted watch-record mutation.

## Authority boundary
Successful output is `GOVERNANCE_IMPROVEMENT_SUSTAINABILITY_RECURRENCE_MONITORING_VERIFIED_READ_ONLY`; otherwise output is `GOVERNANCE_IMPROVEMENT_SUSTAINABILITY_RECURRENCE_MONITORING_BLOCKED`. No action, watch record, decision, control, notification, production state, or runtime state is modified.
