# Phase260 — Governance Incident Trend and SLO Correlation Audit

## Purpose
Read-only assurance over incident recurrence patterns, SLO measurement windows, breach correlation, and incident-to-measurement traceability. The evaluator does not mutate source registers.

## Inputs
A UTF-8 JSON register with:
- `incidents`: array of records containing `id`, `startedAt` (or `startTime`), optional `endedAt` (or `endTime`), `category`, `service`, `recurrenceOf`, and `correctiveActionId`.
- `sloMeasurements`: array of records containing `id`, `windowStart` (or `startedAt`), `windowEnd` (or `endedAt`), `breached`, `service`, `slo`, and optional `incidentIds`.

Timestamps must be parseable by JavaScript Date. Measurement incident references must resolve to incident IDs.

## Run
```sh
node scripts/phase260-governance-incident-trend-correlation-audit.mjs --self-test
node scripts/phase260-governance-incident-trend-correlation-audit.mjs --input docs/fixtures/incident-slo-register.json
node scripts/phase260-governance-incident-trend-correlation-audit.mjs --input docs/fixtures/incident-slo-register.json --output docs/fixtures/incident-slo-report.json
```

The optional output path is repository-root confined. Without `--output`, the report is written to stdout.

## Evaluation
- validates required arrays, unique identifiers, timestamps, and chronology;
- correlates incident intervals with SLO measurement windows, constrained by service when both services are present;
- checks explicit incident references for dangling IDs;
- flags incidents lacking measurement traceability;
- groups repeated service/category patterns;
- reports breached measurement count and structured issues.

## Status and exit codes
- `PASS`: no blocker-level issue; warnings may remain.
- `BLOCKED`: one or more blocker-level issues.
- exit `0`: report generated and status is PASS.
- exit `2`: report generated and status is BLOCKED.
- usage, file, or JSON errors throw and exit non-zero.

## Assurance boundary
This is a deterministic register consistency audit, not proof that incident data is complete, that an SLO breach caused an incident, or that corrective actions were effective. Temporal overlap is correlation only. No network calls, deployment actions, or source-register writes are performed.
