# Phase267 — Governance Third-Party Risk and Vendor Assurance Audit

## Purpose

Read-only assurance review of vendor lifecycle records, contractual traceability, security/privacy due diligence, production access and critical supplier resilience.

## Input

The JSON document must contain a top-level `vendors` array. Vendor records support:

- `vendorId`, `service`, `owner`, `criticality`, `status`
- `lastAssessmentDate`, `nextReviewDate`
- `contract`: `reference`, `effectiveDate`, `expiryDate`
- `securityReview`: `evidence`, `reviewedAt`, `result`
- `processesPersonalData`, `privacyReview`, `dataProcessingAgreement`, `subprocessors`
- `hasProductionAccess`, `accessControlEvidence`
- `exitPlan`, `incidentNotificationHours`, `businessContinuity`

High and critical suppliers receive additional exit-planning, incident-notification and continuity-evidence checks. Personal-data processing and production access activate their respective conditional checks.

## Run

```sh
node scripts/phase267-governance-third-party-risk-vendor-assurance-audit.mjs --self-test
node scripts/phase267-governance-third-party-risk-vendor-assurance-audit.mjs --input path/to/vendor-register.json
node scripts/phase267-governance-third-party-risk-vendor-assurance-audit.mjs --input path/to/vendor-register.json --output path/to/vendor-audit.json
```

Input and output paths are confined to the repository root.

## Checks

- Missing/duplicate vendor identifiers and incomplete vendor profiles.
- Missing or overdue risk assessments and review dates.
- Contract traceability gaps and active vendors with expired contracts.
- Missing security due diligence.
- Privacy review, data-processing terms and subprocessor-register gaps when personal data is processed.
- Missing access-control evidence for vendors with production access.
- Missing exit plans, incident-notification terms or continuity evidence for high/critical vendors.
- Unsupported vendor lifecycle statuses.

## Results and exit codes

The JSON report includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, status, counts and issue details.

- `PASS`: no findings.
- `REVIEW`: findings exist but none are high or critical.
- `BLOCKED`: at least one high or critical finding.
- Exit `0`: PASS or REVIEW; `1`: BLOCKED; `2`: invalid invocation, input or path.

## Assurance boundary

The evaluator checks only supplied vendor-register data. It cannot validate supplier claims, inspect contracts, establish legal sufficiency, test technical controls, confirm insurance, or prove business-continuity capability. Validate evidence and contractual requirements with procurement, legal, privacy, security and service owners. It does not contact vendors, change contracts or revoke access.
