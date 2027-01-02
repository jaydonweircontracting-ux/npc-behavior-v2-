# Phase269 — Governance Security Incident Response, Notification and Lessons-Learned Assurance Audit

## Purpose

Read-only review of incident intake, chronology, severity-based escalation, containment, eradication, recovery validation, notification assessment and post-incident corrective actions.

## Input

The JSON document must contain a top-level `incidents` array. Each incident supports:

- `incidentId`, `reportedBy`, `category`, `severity`, `affectedAssets`, `detectedAt`, `reportedAt`, `status`
- `incidentLead`, `escalation.evidence`, `externalNotification.assessment`
- `containment`: `owner`, `at`, `evidence`
- `eradication`: `completedAt`, `evidence`
- `recovery`: `owner`, `completedAt`, `validationEvidence`
- `postIncidentReview`: `owner`, `completedAt`, `evidence`
- `correctiveActions`: optional array of `actionId`, `owner`, `dueDate`, `status`

Optional `policy.reportingSlaHours` sets a numeric maximum interval between detection and reporting. The evaluator uses date-only precision, so this is a coarse day-based check, not timestamp-level SLA measurement.

## Run

```sh
node scripts/phase269-governance-security-incident-response-lessons-audit.mjs --self-test
node scripts/phase269-governance-security-incident-response-lessons-audit.mjs --input path/to/incident-register.json
node scripts/phase269-governance-security-incident-response-lessons-audit.mjs --input path/to/incident-register.json --output path/to/incident-audit.json
```

Input and output paths are confined to the repository root.

## Checks

- Missing/duplicate incident IDs and incomplete intake.
- Missing or contradictory detection/reporting chronology.
- Unsupported incident lifecycle states.
- Missing containment, eradication and recovery evidence as incidents progress.
- Missing escalation leadership and notification assessment for severe incidents.
- Missing post-incident review and corrective-action register for closed incidents.
- Corrective-action traceability gaps and overdue open actions.
- Breach of configured reporting interval.

## Results and exit codes

The JSON report includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, status, counts and issue details.

- `PASS`: no findings.
- `REVIEW`: findings exist but none are high or critical.
- `BLOCKED`: at least one high or critical finding.
- Exit `0`: PASS or REVIEW; `1`: BLOCKED; `2`: invalid invocation, input or path.

## Assurance boundary

This evaluator relies exclusively on supplied incident-register data. It cannot determine incident severity, verify forensic evidence, establish legal or regulatory notification duties, confirm that notifications were sent, validate containment effectiveness, or independently test recovery. Date-only reporting intervals cannot prove hour-level SLA compliance. Confirm all findings with security, privacy, legal, service and incident-response owners. The script does not contact parties, modify incident records or execute response actions.
