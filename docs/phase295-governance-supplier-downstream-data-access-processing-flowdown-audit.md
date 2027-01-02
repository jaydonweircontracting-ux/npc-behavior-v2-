# Phase295 — Governance Supplier Downstream Data Access, Processing and Contractual Flow-Down Audit

## Purpose
Read-only review of downstream access scope, processing purpose, authorization validity, privileged access, cross-border transfer assessment, retention, revocation, and contractual flow-down evidence.

## Input
JSON object with an `accessRecords` array. Required fields: `id`, `supplier`, `downstreamParty`, `service`, `dataCategories`, `purpose`, `accessLevel`, `authorizationReference`, `owner`, and `reviewedAt`. Optional fields: `approvedPurpose`, `authorizedAt`, `expiresAt`, `lastUsedAt`, `revokedAt`, `status`, `privilegedAccessReview`, `crossBorder`, `transferAssessmentCompleted`, `retentionPeriodDays`, `revocationEvidence`, `staleAccessReviewRequired`, `staleAccessResolved`, `flowDownRequired`, `flowDownReference`, `deletionRequired`, and `deletionConfirmed`.

## Checks
- Inventory completeness and unique access-record IDs.
- Authorization date and expiry validity.
- Defined data categories and approved processing-purpose alignment.
- Privileged-access review and cross-border assessment evidence.
- Retention-period validity and stale-access remediation.
- Revocation timestamps and evidence.
- Required contractual processing flow-down references.
- Data deletion confirmation following termination where required.

## Usage
```sh
node scripts/phase295-governance-supplier-downstream-data-access-processing-flowdown-audit.mjs --input access-register.json
node scripts/phase295-governance-supplier-downstream-data-access-processing-flowdown-audit.mjs --input access-register.json --output access-audit.json
node scripts/phase295-governance-supplier-downstream-data-access-processing-flowdown-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation/input errors.

## Assurance boundary
The audit evaluates supplied access metadata only. It does not inspect identity-provider logs, network traffic, processor systems, data inventories, deletion systems, or executed contract terms. Independent privacy, security, legal, and technical evidence is required to confirm actual downstream processing.
