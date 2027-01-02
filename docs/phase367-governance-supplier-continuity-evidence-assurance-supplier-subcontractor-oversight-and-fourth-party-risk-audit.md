# Phase 367 — Supplier Subcontractor Oversight and Fourth-Party Risk

## Purpose
Review downstream provider inventory, fourth-party dependencies, approval and notification controls, contractual flow-downs, data/security exposure, monitoring, concentration, and exit planning. The audit is deterministic and read-only.

## Input
- \`suppliers[]\`: \`id\`.
- \`subcontractors[]\`: \`id\`, \`supplierId\`, \`legalName\`, \`serviceScope\`, \`riskTier\`, \`critical\`, \`criticalityRationale\`, \`status\`, \`approvalRequired\`, \`approvalStatus\`, \`approvalReference\`, \`notificationRequired\`, \`notifiedAt\`, \`notificationDueAt\`, \`noticeEvidence\`, \`flowDownRequired\`, \`flowDownObligations\`, \`flowDownEvidence\`, \`dataAccess\`, \`dataHandlingAssessment\`, \`securityAccess\`, \`securityAssuranceReference\`, \`locationSensitive\`, \`processingLocations\`, \`monitoringRequired\`, \`monitoringOwner\`, \`lastReviewedAt\`, \`nextReviewDueAt\`, \`concentrationRisk\`, \`concentrationMitigation\`, \`exitRequired\`, \`exitPlanReference\`, \`terminatedAt\`.
- \`dependencies[]\`: \`supplierId\`, \`subcontractorId\`, \`serviceOrAsset\`, \`criticality\`, \`singlePointOfFailure\`, \`contingencyReference\`, \`concentration\`, \`diversificationPlan\`.

Dates should be ISO-8601 strings.

## Checks
1. Downstream provider identity and parent supplier linkage.
2. Service scope, risk tier, criticality rationale, and approval status/evidence.
3. Required advance notification, deadline, and notice evidence.
4. Contractual flow-down obligation description and evidence.
5. Data-handling and security assurance references where downstream access exists.
6. Processing location disclosure for location-sensitive services.
7. Monitoring ownership, last review, and next review deadline.
8. Concentration mitigation, single-point-of-failure contingency, and exit planning.
9. Dependency links to registered suppliers and downstream providers.

## Usage
\`\`\`sh
node scripts/phase367-governance-supplier-continuity-evidence-assurance-supplier-subcontractor-oversight-and-fourth-party-risk-audit.mjs --self-test
node scripts/phase367-governance-supplier-continuity-evidence-assurance-supplier-subcontractor-oversight-and-fourth-party-risk-audit.mjs --input fourth-party-register.json --output fourth-party-audit.json
\`\`\`

## Status and exit codes
- \`PASS\`: no metadata issues.
- \`REVIEW\`: incomplete records need human assessment.
- \`BLOCKED\`: blockers include unresolved supplier/dependency links, active unapproved downstream providers, late/missing required notice, missing mandatory flow-down terms, missing security/data review references, overdue monitoring, or unmitigated single points of failure.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED.

## Limitations
The audit does not discover undisclosed subcontractors, inspect contracts, verify notice delivery, validate security certifications, establish legal compliance, or test continuity controls. References and declarations are treated as supplied metadata, not verified evidence. Risk-tier policy and review cadence require organizational configuration. PASS is not proof of complete fourth-party visibility or effective oversight.
