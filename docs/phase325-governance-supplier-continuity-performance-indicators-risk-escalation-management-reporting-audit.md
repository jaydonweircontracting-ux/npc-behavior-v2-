# Phase 325 — Supplier Continuity Performance Indicators, Risk Escalation and Management Reporting Audit

## Purpose
Evaluate whether continuity metrics have owners, defined thresholds and current measurements; breaches and incidents are escalated; and management reporting discloses exceptions with review evidence.

## Input schema
- `metrics[]`: `id`, `name`, `owner`, `unit`, `period`, `thresholdOperator`, `thresholdValue`, `actualValue`, `measuredAt`, `breach`, optional `escalationId`, `evidenceId`.
- `incidents[]`: `id`, `severity`, `openedAt`, `status`, `owner`, `escalated`, optional `nextReviewDate`, `metricId`, `evidenceId`.
- `reports[]`: `id`, `period`, `preparedBy`, `issuedAt`, `audience`, `summary`, `managementReviewed`, `exceptionsDisclosed`, `evidenceId`.
- `escalations[]`: `id`, `trigger`, `owner`, `decisionMaker`, `raisedAt`, `dueDate`, `status`, optional `resolution`, `closureApproved`, `evidenceId`.
- `evidence[]`: unique `id`, `uri` or `reference`, optional `verified`.

## Checks
Metric definition and measurement completeness, explicit breach state and escalation linkage; incident ownership and escalation; management report issue/review and exception disclosure; escalation accountability, due dates and closure approval; evidence link resolution and verification state.

## Usage
```sh
node scripts/phase325-governance-supplier-continuity-performance-indicators-risk-escalation-management-reporting-audit.mjs --input performance-register.json
node scripts/phase325-governance-supplier-continuity-performance-indicators-risk-escalation-management-reporting-audit.mjs --input performance-register.json --output performance-audit.json
node scripts/phase325-governance-supplier-continuity-performance-indicators-risk-escalation-management-reporting-audit.mjs --self-test
```

## Status and exit codes
`PASS`: no findings; `REVIEW`: non-blocking evidence or incident-review gaps; `BLOCKED`: mandatory metric, escalation, reporting or evidence requirements fail. Exit codes: 0 PASS, 1 REVIEW or self-test failure, 2 BLOCKED or execution/input error.

## Assurance boundary
The audit evaluates supplied data and assertions only. It does not independently calculate service availability, validate source telemetry, determine materiality, authenticate reports, or establish regulatory compliance. Metric definitions, thresholds and management decisions require accountable human approval.
