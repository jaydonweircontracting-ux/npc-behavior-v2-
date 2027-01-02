# Phase 369 — Supplier Operational Incident Notification and Service Disruption

## Purpose
Audit supplier incident records for severity, disruption timeline, contractual notice, customer impact, escalation, recovery, and post-incident corrective action. The script is deterministic and read-only.

## Input
- \`suppliers[]\`: \`id\`.
- \`incidents[]\`: \`id\`, \`supplierId\`, \`title\`, \`description\`, \`severity\` (low/medium/high/critical), \`status\`, \`detectedAt\`, \`startedAt\`, \`restoredAt\`, \`resolvedAt\`, \`serviceDisrupted\`, \`affectedServices\`, \`impactSummary\`, \`incidentOwner\`, \`notificationRequired\`, \`notifiedAt\`, \`notificationDueAt\`, \`notificationEvidence\`, \`escalationReference\`, \`regulatoryAssessmentRequired\`, \`regulatoryAssessmentReference\`, \`recoveryRequired\`, \`recoveryStartedAt\`, \`recoveryMilestones\`, \`recoveryValidationReference\`, \`nextUpdateDueAt\`, \`postIncidentReviewReference\`.
- \`correctiveActions[]\`: \`incidentId\`, \`owner\`, \`dueAt\`, \`status\`, \`closureEvidence\`, \`repeatIncident\`, \`rootCauseReference\`.

Dates should be ISO-8601 strings.

## Checks
1. Incident identity, supplier linkage, description, severity, and detection/disruption timestamps.
2. Restoration and resolution chronology.
3. Affected service and customer/business impact descriptions.
4. Required contractual notification, deadline compliance, and delivery evidence reference.
5. Escalation reference for high/critical incidents and regulatory assessment reference where required.
6. Recovery start, milestones, and validation evidence.
7. Open-incident update deadlines and post-incident review references.
8. Corrective-action linkage, ownership, due dates, closure evidence, and repeat-incident root-cause review.

## Usage
\`\`\`sh
node scripts/phase369-governance-supplier-continuity-evidence-assurance-supplier-operational-incident-notification-and-service-disruption-audit.mjs --self-test
node scripts/phase369-governance-supplier-continuity-evidence-assurance-supplier-operational-incident-notification-and-service-disruption-audit.mjs --input supplier-incident-register.json --output supplier-incident-audit.json
\`\`\`

## Status and exit codes
- \`PASS\`: no metadata issues.
- \`REVIEW\`: incomplete records require human assessment.
- \`BLOCKED\`: blockers include unresolved supplier/incident links, missing required notice, late or missed notice deadlines, missing severe-incident escalation, invalid restoration chronology, and overdue open-incident updates or corrective actions.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED.

## Limitations
The audit does not interpret contract wording, calculate legal/regulatory reporting duties, verify notification delivery, establish customer loss, validate recovery, or independently investigate incidents. Deadline fields and evidence references are treated as supplied metadata. PASS is not proof that all incidents were reported on time or that services were fully restored.
