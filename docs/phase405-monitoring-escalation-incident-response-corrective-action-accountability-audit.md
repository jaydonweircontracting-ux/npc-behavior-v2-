# Phase 405 — Monitoring Escalation, Incident Response and Corrective Action Accountability Audit

## Purpose
A deterministic, read-only audit of escalation policies, incidents, acknowledgments, corrective actions and evidence references. It identifies missing ownership, invalid response windows, late or missing acknowledgments, unresolved corrective actions and unsupported closure records. It does not send notifications, change incident state, assign staff or certify that an incident response was effective.

## Input
UTF-8 JSON object:
- `escalationPolicies`: records with `id`, `owner`, `status`, and `levels`. Each level has a unique positive integer `level`, `owner` or `role`, and positive `acknowledgmentMinutes`.
- `incidents`: records with `id`, `policyId`, `severity`, `status`, `openedAt`, `owner`; closed/resolved records should include `resolutionEvidenceRef`.
- `acknowledgments`: records with `id`, `incidentId`, `acknowledger`, and `acknowledgedAt`.
- `correctiveActions`: records with `id`, `incidentId`, `owner`, `status`, `dueAt`; closed/complete records should include `completedAt` and registered `evidenceRef`.
- `evidence`: records with `id`, `reference`, `capturedAt`, and `kind`.

Dates should be ISO-8601. The evaluator accepts an explicit clock for deterministic tests; CLI execution uses a fixed default clock of 2027-01-02T00:00:00Z. Supply the appropriate clock through the exported `evaluate` function when auditing a different as-of date.

## Checks
1. Missing and duplicate record IDs.
2. Missing policy ownership/status/levels, duplicate or invalid escalation levels and non-positive acknowledgment windows.
3. Incident references to unknown escalation policies, missing incident severity/status/owner, invalid/future opening dates.
4. Acknowledgments with missing responder/date, future timestamps or unknown incident references.
5. Open incidents without an acknowledgment inside the first escalation level's response window.
6. Corrective actions with missing owners/status/due dates, unknown incident references, overdue open actions and incomplete closure evidence.
7. Closed incidents with open corrective actions, missing resolution evidence or unregistered resolution evidence.
8. Evidence reference duplication, missing metadata, invalid capture dates and future-dated evidence.

## Report and exit codes
The report includes schema version, phase, audit name, read-only/mutation flags, evaluation time, status, issues, summary counts and per-incident acknowledgment/action status.
- `PASS`: no metadata issues found.
- `REVIEW`: review-level issues exist.
- `BLOCKED`: identity or referential-integrity blockers exist.
- Exit `0`: PASS; `1`: REVIEW; `2`: BLOCKED or invalid invocation.

## Usage
```sh
node scripts/phase405-monitoring-escalation-incident-response-corrective-action-accountability-audit.mjs --self-test
node scripts/phase405-monitoring-escalation-incident-response-corrective-action-accountability-audit.mjs --input register.json
node scripts/phase405-monitoring-escalation-incident-response-corrective-action-accountability-audit.mjs --input register.json --output report.json
```

## Limitations
The first escalation-level window is used as the initial acknowledgment threshold. This metadata audit does not model paging delivery, business calendars, time zones beyond parsed timestamps, severity-specific policy selection, escalation retries, human availability, incident command quality or whether an acknowledgment represented meaningful action. Evidence references are not evidence-content validation. Operational response and treatment effectiveness require separate controls and human review.
