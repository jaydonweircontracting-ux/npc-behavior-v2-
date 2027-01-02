# Phase152 — Governance Exception Trend Analysis and Preventive Control Audit

## Purpose
Analyze a closed governance exception window, verify reproducible category counts, and audit independently tested preventive controls. This phase is read-only.

## Inputs
- Clean Phase151 escalation-resolution report and Phase150 recertification report with exact SHA-256 values.
- Complete, time-bounded exception inventory with unique IDs, categories, severity, source phase, and disposition.
- Reproducible analysis methodology and category summaries linked to evidence hashes.
- At least two distinct preventive controls covering every observed exception category, independently tested with evidence.
- Distinct analyst and independent control reviewer, neither of whom owns a listed preventive control.
- Preventive plans and accountable owners for every high-severity exception.
- Explicit no-record-mutation, no-archive-mutation, no-control-change, no-notification, no-deletion, and no-execution flags.

## Run
```bash
node --check scripts/phase152-governance-exception-trend-analysis.mjs
node scripts/phase152-governance-exception-trend-analysis.mjs --self-test
node scripts/phase152-governance-exception-trend-analysis.mjs --resolutionReport artifacts/phase151/missed-review-escalation-resolution-report.json --recertificationReport artifacts/phase150/retention-governance-recertification-report.json --trend artifacts/phase152/governance-exception-trend.json --out artifacts/phase152/governance-exception-trend-report.json
```

## Boundary
A clean result verifies supplied trend and preventive-control evidence only. It does not alter controls, create plans, notify owners, mutate records or archives, delete evidence, execute workloads, or change production/runtime state.
