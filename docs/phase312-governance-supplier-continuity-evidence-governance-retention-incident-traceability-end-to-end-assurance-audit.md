# Phase 312 — Supplier Continuity Evidence Governance, Retention-to-Incident Traceability and End-to-End Assurance Reconciliation Audit

## Purpose

Reconcile the supplier-continuity evidence lifecycle across governance, retention, access, backup/recovery and security-incident registers. This read-only audit focuses on cross-register links and critical lifecycle assertions, rather than replacing the specialized checks in Phases 308–311.

## Script

`scripts/phase312-governance-supplier-continuity-evidence-governance-retention-incident-traceability-end-to-end-assurance-audit.mjs`

## Input registers

The input is one JSON object. Each register is an optional array; identifiers are expected to be unique within each register.

- `evidenceRecords`: `id`, `retentionScheduleId`, `classification`, `owner`, `backupPolicyId`.
- `retentionSchedules`: `id`.
- `legalHolds`: `id`, `evidenceRecordId`, `status`, `authorityReference`, `scope`, and for released/closed holds `releaseEvidenceReference`.
- `retrievalTests`: `id`, `evidenceRecordId`, `outcome`, `testedAt`, `tester`.
- `disposals`: `id`, `evidenceRecordId`, `status`, `authorizationReference`, `verificationReference`.
- `retentionExceptions`: `id`, `owner`, `remediation`, `dueAt`, `status`.
- `backupPolicies`: `id`; `backups`: `id`, `policyId`, `status`, `evidenceRecordIds[]`.
- `protectedCopies`: `id`, `backupId`, `separateFromPrimary`, `status`.
- `restoreTests`: `id`, `backupId`, `outcome`, `integrityVerified`, `metadataPreserved`, `auditTrailPreserved`.
- `accessGrants`: `id`, `evidenceRecordId`, `principal`, `scope`, `approvedBy`, `status`, optional `expiresAt`; `accessEvents`: `id`, `grantId`, `actor`, `action`, `occurredAt`.
- `disclosures`: `id`, `evidenceRecordId`, `approvalReference`, `recipient`, `purpose`.
- `accessReviews`: `id` (included in register counts).
- `incidents`: `id`, optional `status`; `securityAlerts`: `id`, `incidentId`; `responseActions`: `id`, `incidentId`.
- `forensicArtifacts`: `id`, `incidentId`, `evidenceId`, `integrityDigest`, `integrityVerified`.
- `custodyTransfers`: `id`, `artifactId`; `notifications`: `id`, `incidentId`.

## Reconciliation checks

1. Unique IDs and referential integrity across all supplied registers.
2. Evidence ownership, classification, retention schedule and backup-policy assignment.
3. Evidence inclusion in backup scope; successful backup status; protected-copy availability and separation; restore integrity and metadata/audit-trail preservation.
4. Legal-hold evidence linkage, authority/scope fields, release evidence, and prevention of recorded completed disposal while a linked hold remains active.
5. Retrieval-test traceability and retention-exception ownership, remediation and overdue status.
6. Evidence access grant linkage, approval fields, expiry state and event-to-grant traceability.
7. Disclosure evidence linkage and approval/recipient/purpose records.
8. Alert/action-to-incident, forensic-artifact-to-incident, custody-transfer-to-artifact and notification-to-incident links.
9. Warning when a resolved incident has forensic artifacts without a recorded custody transfer.

## Usage

```sh
node scripts/phase312-governance-supplier-continuity-evidence-governance-retention-incident-traceability-end-to-end-assurance-audit.mjs --input register.json
node scripts/phase312-governance-supplier-continuity-evidence-governance-retention-incident-traceability-end-to-end-assurance-audit.mjs --input register.json --output phase312-report.json
node scripts/phase312-governance-supplier-continuity-evidence-governance-retention-incident-traceability-end-to-end-assurance-audit.mjs --self-test
```

## Output and exit codes

The report contains `schemaVersion`, `readOnly`, `mutated`, `status`, `issues` and register counts.

- `PASS`: no findings.
- `REVIEW`: warnings only.
- `BLOCKED`: one or more errors.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED. Invalid input or runtime errors may produce another non-zero exit.

## Assurance boundary

The audit evaluates supplied register data only. It does not independently verify retention obligations, legal-hold authority, access approvals, backup media, cryptographic digests, notification duties, incident facts or actual restoration capability. Missing registers are treated as empty arrays; a PASS therefore means only that the supplied records contain no detected findings, not that every required register was supplied or that the control environment is complete. Specialized phase audits and independent evidence sampling remain necessary. The script is local, deterministic and read-only.

## Execution record

The associated repository commit establishes source persistence only. Self-tests, external review, CI, deployment and operational exercises must be tracked separately and are not implied by a commit.
