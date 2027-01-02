# Phase276 — Governance Data Protection, Encryption, Key Management and Secrets Handling Assurance Audit

## Purpose

A read-only audit of a supplied data-protection evidence register. It reviews data-store ownership and classification, encryption at rest and in transit, cryptographic key lifecycle and access, secrets custody and rotation, certificate expiry, backup encryption and restore testing, and time-bounded exceptions.

The script does not connect to data stores, vaults, KMS/HSM services, certificate authorities, backup systems, or production infrastructure. It does not reveal secret values, rotate keys, renew certificates, or change configuration.

## Run

```sh
node scripts/phase276-governance-data-protection-encryption-key-secrets-audit.mjs --self-test
node scripts/phase276-governance-data-protection-encryption-key-secrets-audit.mjs --input <register.json>
node scripts/phase276-governance-data-protection-encryption-key-secrets-audit.mjs --input <register.json> --output <report.json>
```

Input and output paths must resolve inside the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage, path, or JSON parsing error.

## Register structure

Optional root field: `certificateWarningDays` (defaults to 30).

- `dataStores[]`: `id`, `owner`, `dataClassification`, `encryptionRequired`, `encryptionAtRest`, `encryptionInTransitRequired`, `encryptionInTransit`, `sensitive`, `encryptionKeyId`, optional `crossBorder`, `transferAssessmentRef`, `retentionRequired`, `retentionPolicyRef`
- `keys[]`: `id`, `owner`, `purpose`, `algorithm`, `status`, `rotationCadenceDays`, `lastRotatedAt`, optional `accessReviewRequired`, `accessReviewedAt`, `backupRequired`, `recoveryTested`
- `secrets[]`: `id`, `owner`, `storageLocation`, `approvedVault`, `exposed`, `status`, `rotationCadenceDays`, `lastRotatedAt`
- `certificates[]`: `id`, `owner`, `renewalOwner`, `expiresAt`
- `backups[]`: `id`, `dataStoreId`, `encryptionRequired`, `encrypted`, `lastRestoreTestAt`, optional `restoreTestCadenceDays` (defaults to 365), `sensitive`, `keyId`
- `keyAccessEvents[]`: `id`, `keyId`, `actor`, `occurredAt`, `privileged`, `approvalRef`
- `exceptions[]`: `id`, `scope`, `owner`, `approver`, `rationale`, `expiresAt`

Dates must be parseable date/time strings. The register must contain identifiers and evidence references only—never secret values, passwords, private keys, tokens, or credential material.

## Checks

The audit identifies missing/duplicate data-store and key identifiers; missing ownership/classification; absent required encryption at rest or in transit; unlinked sensitive stores; missing cross-border transfer or retention evidence; unknown key references; incomplete key ownership/configuration; missing or overdue key rotation, access review, or recovery testing; secrets outside approved vaults, exposed secrets not recorded as rotated, and missing/overdue secret rotation; missing, expired, or near-expiry certificates; unencrypted required backups, unknown backup stores/keys, and missing/overdue restore tests; incomplete or unapproved privileged key-access records; and incomplete or expired exceptions.

Critical or high findings produce BLOCKED. Medium findings are reported but do not independently block the result.

## Output and assurance boundary

The report includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation time, record counts, severity counts, and stable issue codes. PASS means only that the supplied records passed these programmed checks. It does not prove encryption is active in production, key strength is adequate, a vault is secure, a certificate chain is trusted, or backups are recoverable.

The self-test includes clean and negative fixtures and must be executed separately before claiming test success. No production secrets or runtime/game files are accessed or modified.
