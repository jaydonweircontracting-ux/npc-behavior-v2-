# Phase 354 — Supplier Continuity Evidence Assurance: Security Incident Response, Containment, Recovery, and Lessons Learned

## Purpose

Audit the governance metadata for security incidents that may affect supplier-continuity evidence or services. The read-only checks cover response playbooks, classification, accountable incident leadership, containment decisions, communications, recovery authorization, service restoration, data-integrity verification, post-incident review, and corrective-action effectiveness.

This script does not connect to incident-management platforms, execute containment or recovery, notify suppliers, or independently validate referenced evidence.

## Input schema

Provide a JSON object with optional arrays:

- `playbooks[]`: `id`, `incidentType`, `owner`, `severityCriteria`, `escalationPath`, `communicationPlan`, `tested`, `lastTestedAt`.
- `incidents[]`: `id`, `title`, `category`, `severity`, `detectedAt`, `incidentLead`, `playbookId`, `status`, `containmentDecisionRef`, `communicationsRef`, `notificationRequired`, `notificationEvidenceRef`, `supplierImpact`, `supplierImpactAssessmentRef`, `rootCauseRef`, `recoveryApprovalRef`, `restorationEvidenceRef`, `postIncidentReviewRef`, `closedAt`.
- `recoveries[]`: `id`, `incidentId`, `service`, `owner`, `authorizedBy`, `authorizationRef`, `validationRef`, `restoredAt`, `dataIntegrityVerified`.
- `correctiveActions[]`: `id`, `incidentId`, `finding`, `owner`, `dueAt`, `status`, `effectivenessEvidenceRef`.

Use stable IDs and ISO-8601 timestamps. Evidence references should resolve to controlled incident, approval, communication, validation, review, or remediation records.

## Audit checks

1. Playbooks have stable identifiers, scope, accountable owners, classification criteria, escalation and communications paths, and exercise records.
2. Incidents have classification, severity, detection time, incident lead, playbook linkage and status.
3. Active incidents document containment decisions and communications.
4. Closed incidents retain root-cause, recovery-approval, restoration, post-incident review and closure-time references.
5. Required notifications have evidence; supplier-impacting events have an impact assessment.
6. Recovery records link to an incident, accountable owner, explicit authorization, validation evidence, restoration time and data-integrity verification.
7. Corrective actions have linked findings, owners, due dates and status; overdue work is flagged, and closed work requires effectiveness evidence.

## Run

```sh
node scripts/phase354-governance-supplier-continuity-evidence-assurance-security-incident-response-containment-recovery-lessons-learned-audit.mjs --input register.json
node scripts/phase354-governance-supplier-continuity-evidence-assurance-security-incident-response-containment-recovery-lessons-learned-audit.mjs --input register.json --output report.json
node scripts/phase354-governance-supplier-continuity-evidence-assurance-security-incident-response-containment-recovery-lessons-learned-audit.mjs --self-test
```

## Status and exit codes

- `PASS`: no findings from the implemented metadata checks.
- `REVIEW`: missing or incomplete governance metadata requires human review.
- `BLOCKED`: a blocker exists, such as an unowned incident, undocumented containment, missing closed-incident evidence, unauthorized recovery, or overdue corrective action.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED.

## Limitations and operational caution

A populated field or evidence reference is not proof that the underlying action occurred or was effective. Validate referenced artifacts, timestamps, approvals, notification delivery, recovery tests, and action effectiveness independently. Adapt severity criteria and deadlines to the organization's incident-response policy, contractual duties, applicable law, and supplier-specific recovery objectives. Do not use this audit as a substitute for an incident commander or approved response procedure.
