# Phase293 — Governance Supplier Change Events, Materiality and Escalation Audit

## Purpose
Read-only review of supplier change detection, impact assessment, materiality decisions, approvals, notifications, reassessment, and resolution evidence.

## Input
JSON object with a `changeEvents` array. Required fields: `id`, `supplier`, `changeType`, `description`, `detectedAt`, `detectedBy`, `materiality`, `impactAssessment`, and `owner`. Optional fields: `assessedAt`, `riskReassessmentRequired`, `riskReassessmentCompleted`, `notificationRequired`, `notifiedAt`, `notificationCompliant`, `approvalReference`, `status`, `resolutionEvidence`, `dueAt`, `contractImpact`, `securityImpact`, and `rejectionRationale`.

## Checks
- Required event traceability and unique IDs.
- Detection, assessment, notification, resolution, and due-date validity.
- Assessment chronology and material-change assessment completeness.
- Risk reassessment and approval traceability for material changes.
- Required notification timestamp and compliance status.
- Overdue unresolved events and unknown contract/security impacts.
- Resolution evidence and rationale for rejected changes.

## Usage
```sh
node scripts/phase293-governance-supplier-change-events-materiality-escalation-audit.mjs --input changes.json
node scripts/phase293-governance-supplier-change-events-materiality-escalation-audit.mjs --input changes.json --output change-audit.json
node scripts/phase293-governance-supplier-change-events-materiality-escalation-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation/input errors.

## Assurance boundary
The audit evaluates supplied change records only. It does not independently discover supplier changes, validate impact analysis, decide materiality under contract or regulation, or confirm approvals and notifications against source systems. Those require independent evidence and stakeholder review.
