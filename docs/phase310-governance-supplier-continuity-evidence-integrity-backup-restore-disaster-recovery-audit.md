# Phase 310 — Supplier Continuity Evidence Integrity, Backup/Restore Validation and Disaster-Recovery Preservation Audit

## Purpose

Provide a deterministic, read-only audit of whether supplier-continuity evidence is assigned to backup policies, included in successful backup executions, protected by separated copies, and recoverable with integrity and recovery objectives demonstrated.

This is an evidence-register review. It does not connect to backup platforms, restore data, verify cryptographic material independently, or certify disaster-recovery capability.

## Script

`scripts/phase310-governance-supplier-continuity-evidence-integrity-backup-restore-disaster-recovery-audit.mjs`

## Input

JSON object with these optional arrays:

- `backupPolicies`: `id`, `frequencyDays`.
- `evidenceRecords`: `id`, `backupPolicyId`.
- `backups`: `id`, `policyId`, `startedAt`, `completedAt`, `status`, `evidenceRecordIds[]`.
- `protectedCopies`: `id`, `backupId`, `storageClass` or `immutable`, `location`, `separateFromPrimary`, `status`.
- `restoreTests`: `id`, `backupId`, `testedAt`, `tester`, `outcome`, `integrityVerified`, `metadataPreserved`, `auditTrailPreserved`, `actualRpoMinutes`, `targetRpoMinutes`, `actualRtoMinutes`, `targetRtoMinutes`, `integrityCheckReference`, `reconciliationReference`.
- `backupExceptions`: `id`, `owner`, `remediation`, `dueAt`, `status`, and for closed items `closedAt`, `closureEvidenceReference`.

Dates must be parseable date/time strings. RPO and RTO values are non-negative minutes. The evaluator uses the supplied current-time value for deterministic stale-backup and overdue-exception checks.

## Checks

1. Unique identifiers and valid policy/evidence/backup relationships.
2. Every evidence record has a backup policy and appears in at least one backup scope.
3. Backup execution timestamps, successful status, policy freshness and non-empty evidence scope.
4. Protected-copy linkage, availability, immutable designation, location and separation from primary storage.
5. Restore-test linkage, tester/date, successful outcome and explicit integrity, metadata and audit-trail preservation.
6. Actual RPO/RTO compared with declared targets.
7. Integrity-check and source-to-restored reconciliation references.
8. Exception ownership, remediation, due dates, overdue status and closure evidence.

## Usage

```sh
node scripts/phase310-governance-supplier-continuity-evidence-integrity-backup-restore-disaster-recovery-audit.mjs --input register.json
node scripts/phase310-governance-supplier-continuity-evidence-integrity-backup-restore-disaster-recovery-audit.mjs --input register.json --output phase310-report.json
node scripts/phase310-governance-supplier-continuity-evidence-integrity-backup-restore-disaster-recovery-audit.mjs --self-test
```

## Result and exit codes

The JSON report contains `schemaVersion`, `readOnly`, `mutated`, `status`, `issues` and a record-count summary.

- `PASS`: no findings.
- `REVIEW`: warnings only.
- `BLOCKED`: one or more errors.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED; other runtime/input errors may terminate with a non-zero process error.

## Assurance boundary

A register reference is not proof that a backup exists, is immutable, is geographically independent, or can be restored. Restore-test outcomes and integrity references are asserted inputs and require independent sampling, platform logs, cryptographic verification, and witnessed recovery exercises where appropriate. This script is local and read-only; it makes no network calls and does not alter evidence, policies, backups, exceptions, or operational controls.

## Execution record

Implementation and repository persistence are tracked by the associated Git commit. Self-test, external review, CI, deployment and operational restore testing must be recorded separately; committing this audit does not imply those activities occurred.
