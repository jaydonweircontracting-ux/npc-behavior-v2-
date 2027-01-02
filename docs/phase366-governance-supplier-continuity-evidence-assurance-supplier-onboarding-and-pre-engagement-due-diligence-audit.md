# Phase 366 — Supplier Onboarding and Pre-Engagement Due Diligence

## Purpose
Audit supplier onboarding metadata before engagement, including risk classification, ownership declarations, due-diligence domains, independent review, approval gates, exceptions, and periodic reassessment. The tool is deterministic and read-only.

## Input
- \`suppliers[]\`: \`id\`, \`legalName\`, \`businessOwner\`, \`serviceDescription\`, \`riskTier\` (low/medium/high/critical), \`status\`, \`assessmentStartedAt\`, \`approvalStatus\`, \`approvedAt\`, \`approvalReference\`, \`enhancedReviewRequired\`, \`reassessmentRequired\`, \`lastReviewedAt\`, \`nextReviewDueAt\`, \`riskAccepted\`, \`riskOwner\`, \`riskAcceptanceExpiresAt\`.
- \`dueDiligenceReviews[]\`: \`supplierId\`, \`completedAt\`, \`recommendation\`, \`independentReviewRequired\`, \`independentReviewer\`, \`ownership.beneficialOwnersDeclaration\`, \`ownership.controlChangesDisclosure\`, and \`domains\` entries for ownership, security, privacy, compliance, financial, and continuity. Each domain may include \`status\` and \`resolutionReference\`.
- \`exceptions[]\`: \`supplierId\`, \`scope\`, \`approver\`, \`expiresAt\`, \`compensatingControls\`.

Dates should be ISO-8601 strings.

## Checks
1. Supplier identity, legal name, internal owner, service scope, and recognized risk tier.
2. Linked and completed due-diligence review covering ownership, security, privacy, compliance, financial health, and continuity.
3. Beneficial ownership and control-change declarations.
4. Resolution references for adverse or unresolved domain findings.
5. Independent reviewer where required; documented recommendation.
6. Approval status, approval date, and evidence reference for engaged suppliers.
7. Enhanced-review flag for high/critical suppliers.
8. Reassessment due dates and expiry/ownership of accepted risks.
9. Exception supplier linkage, scope, approver, expiry, and compensating controls.

## Usage
\`\`\`sh
node scripts/phase366-governance-supplier-continuity-evidence-assurance-supplier-onboarding-and-pre-engagement-due-diligence-audit.mjs --self-test
node scripts/phase366-governance-supplier-continuity-evidence-assurance-supplier-onboarding-and-pre-engagement-due-diligence-audit.mjs --input supplier-onboarding-register.json --output supplier-onboarding-audit.json
\`\`\`

## Status and exit codes
- \`PASS\`: no metadata issues.
- \`REVIEW\`: incomplete or ambiguous records need human review.
- \`BLOCKED\`: blockers include duplicate/missing identities, unresolved supplier links, missing linked due diligence, engagement without approval, unresolved adverse findings, overdue reassessment, or incomplete/expired risk exceptions.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED.

## Limitations
The audit does not perform sanctions screening, validate beneficial ownership, query credit or corporate registries, assess actual security controls, interpret law or contracts, or verify source documents. A populated reference is not proof that evidence is authentic or sufficient. Risk-tier thresholds and domain requirements must be configured and approved by the organization. PASS is not proof of supplier suitability or compliance.
