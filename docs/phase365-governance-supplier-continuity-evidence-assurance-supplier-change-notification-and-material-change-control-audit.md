# Phase 365 — Supplier Change Notification and Material Change Control

## Purpose
Review supplier change records for advance notice, material-change approval, impact assessment, and updates to security, continuity, and risk records. This is a deterministic, read-only metadata audit.

## Input
- \`suppliers[]\`: \`id\`.
- \`changes[]\`: \`id\`, \`supplierId\`, \`category\`, \`description\`, \`proposedAt\`, \`effectiveAt\`, \`notificationRequired\`, \`notifiedAt\`, \`notificationDueAt\`, \`noticeEvidence\`, \`material\`, \`approvalRequired\`, \`status\`, \`approvedBy\`, \`subcontractorChange\`, \`subcontractorDetails\`, \`locationChange\`, \`newLocation\`, \`securityImpact\`, \`securityReviewRequired\`, \`securityAssessmentReference\`, \`continuityImpact\`, \`continuityUpdateReference\`, \`riskImpact\`, \`riskRegisterReference\`, \`rejectionRationale\`.
- \`impactAssessments[]\`: \`changeId\`, \`assessor\`, \`assessedAt\`, \`serviceImpact\`, \`securityImpact\`, \`continuityImpact\`, \`riskDecision\`, \`riskAccepted\`, \`riskOwner\`, \`acceptanceExpiresAt\`.

Dates should be ISO-8601 strings.

## Checks
1. Change IDs are unique and supplier references resolve.
2. Category, description, proposal and effective dates are present.
3. Required notice is recorded, supported by an evidence reference, and not later than its recorded deadline.
4. Material changes are approved; approval records identify the approver.
5. Subcontractor and location changes include identifying details.
6. Security-impacting changes reference a security assessment; continuity- and risk-impacting changes reference corresponding updates.
7. Impact assessments resolve to changes and record assessor, date, service/security/continuity impacts and a risk decision.
8. Risk acceptance records include owner and expiry.

## Usage
\`\`\`sh
node scripts/phase365-governance-supplier-continuity-evidence-assurance-supplier-change-notification-and-material-change-control-audit.mjs --self-test
node scripts/phase365-governance-supplier-continuity-evidence-assurance-supplier-change-notification-and-material-change-control-audit.mjs --input supplier-change-register.json --output supplier-change-audit.json
\`\`\`

## Status and exit codes
- \`PASS\`: no metadata issues.
- \`REVIEW\`: gaps require human review.
- \`BLOCKED\`: blockers include unresolved supplier/change identity, missing required notice, late notice, unapproved material change, or missing mandatory security assessment.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED.

## Limitations
The audit does not interpret contract clauses, establish legal notice deadlines, verify delivery, inspect assessment evidence, validate supplier identity, or prove that approvals preceded actual implementation. It relies on supplied metadata and references. A PASS is not proof of compliance or safe change execution.
