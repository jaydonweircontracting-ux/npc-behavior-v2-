# Phase 350 — Supplier Continuity Evidence Assurance: Evidence Retention, Version History, Integrity, and Audit-Trail Preservation

## Purpose

Audit the metadata needed to preserve supplier-continuity evidence over time: custodianship, repository references, retention periods, legal holds, version history, digest records, disposal approvals, and audit-event traceability.

The audit is read-only. It does not retrieve evidence bytes, recompute hashes, establish repository immutability, or prove that an audit log is complete.

## Inputs

A JSON object with optional arrays:

- `evidence[]`: `id`, `owner`, `repositoryRef`, `classification`, `retentionUntil`, `legalHold`, `legalHoldRef`, `sha256`, `versions[]`, `currentVersion`, `disposition`, `disposalApprovalRef`.
- `evidence[].versions[]`: `version`, `recordedAt`, `changeRef`, `digest`, `recordedBy`.
- `auditEvents[]`: `id`, `evidenceId`, `actor`, `action`, `occurredAt`, `eventRef`.

Dates should be ISO-8601 values. Digests are expected to be 64-character hexadecimal SHA-256 strings.

## Checks

- Stable and unique evidence and audit-event identifiers.
- Evidence custodian, repository reference and classification.
- Retention expiry, with explicit legal-hold exception and supporting reference.
- SHA-256 digest formatting for the current evidence record and each version.
- Version numbering, timestamps, change references, recorders and current-version resolution.
- Disposal approval when an item is marked deleted.
- Audit-event evidence linkage, actor, action, timestamp and source-event reference.

## Run

```sh
node scripts/phase350-governance-supplier-continuity-evidence-assurance-evidence-retention-version-history-integrity-audit-trail-preservation-audit.mjs --input register.json
node scripts/phase350-governance-supplier-continuity-evidence-assurance-evidence-retention-version-history-integrity-audit-trail-preservation-audit.mjs --input register.json --output report.json
node scripts/phase350-governance-supplier-continuity-evidence-assurance-evidence-retention-version-history-integrity-audit-trail-preservation-audit.mjs --self-test
```

## Results and exit codes

- `PASS`: no findings from implemented metadata checks.
- `REVIEW`: completeness or traceability needs human attention.
- `BLOCKED`: a blocker exists, such as expired retention without a hold, missing disposal approval, or unlinked audit event.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED.

## Limitations

A well-formed digest is not proof that the digest matches the stored file. Hash verification requires retrieving the exact bytes through an approved evidence process and recomputing the digest. Retention and legal-hold decisions must be confirmed against applicable law and organizational policy. A register export may be incomplete; an empty input is not evidence that no records require preservation.
