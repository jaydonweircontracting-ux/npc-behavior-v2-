# Phase278 — Governance Data Retention, Deletion Verification and Records Lifecycle Assurance Audit

## Purpose

Read-only assessment of a supplied records-lifecycle register. It checks retention-rule completeness, expired records, deletion authorization and verification, backup expiry, legal-hold authority and review, third-party deletion confirmation, and secure-disposal evidence.

The audit does not delete records, alter backups, release legal holds, contact vendors, or access production data stores. It does not provide legal advice or decide statutory retention periods.

## Run

```sh
node scripts/phase278-governance-data-retention-deletion-records-lifecycle-audit.mjs --self-test
node scripts/phase278-governance-data-retention-deletion-records-lifecycle-audit.mjs --input <register.json>
node scripts/phase278-governance-data-retention-deletion-records-lifecycle-audit.mjs --input <register.json> --output <report.json>
```

Paths must remain within the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage/path/parse error.

## Register structure

- `records[]`: `id`, `owner`, `dataClassification`, `retentionRuleRef`, `retentionDays`, `createdAt`, `status`, optional `legalHold`, `deletionJobId`
- `deletionJobs[]`: `id`, `scope`, `authorizedBy`, `authorizedAt`, `status`, `dueAt`, `completedAt`, `verificationRef`, `irreversible`, `method`, `recordIds[]`
- `backups[]`: `id`, `owner`, `retentionRuleRef`, `createdAt`, `retentionDays`, `status`, `deletionEvidenceRef`
- `legalHolds[]`: `id`, `scope`, `authorityRef`, `owner`, `issuedAt`, `status`, `reviewDueAt`, `releasedAt`, `releaseAuthorityRef`
- `vendorDeletions[]`: `id`, `vendorName`, `owner`, `status`, `dueAt`, `completedAt`, `confirmationRef`, `legalHold`, `deletionRequired`
- `disposals[]`: `id`, `assetOrRecordRef`, `method`, `owner`, `disposedAt`, `certificateRef`, `sensitive`, `witnessed`, `independentVerificationRef`

Use synthetic identifiers and evidence references. Do not put personal data, record contents, credentials, or confidential legal matter details into test fixtures.

## Checks

The audit flags empty/duplicate record identifiers; missing owners, classifications, or retention rules; expired records not marked deleted/disposed; records marked deleted without a linked deletion job; incomplete deletion authorization or verification; overdue open deletion jobs; unknown record/job links; incomplete or expired backup-retention records; missing backup deletion evidence; incomplete legal-hold authority, overdue hold reviews, and incomplete release evidence; incomplete/overdue vendor deletion and missing confirmation; and disposal records without method, owner, date, certificate, or independent verification for sensitive disposal.

Critical or high findings produce BLOCKED. Medium findings are reported but do not independently block the result. A record marked under legal hold is surfaced for review rather than automatically treated as eligible for deletion.

## Output and assurance boundary

Output includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation timestamp, record counts, severity counts, and stable issue codes. PASS means only that supplied records passed these programmed checks. It does not prove physical or logical deletion, backup purge completion, legal-hold validity, or compliance with applicable law.

The self-test includes clean and negative fixtures and must be run separately before reporting test success. No production systems, game runtime files, or actual records are modified.
