# Phase255 — Governance Evidence Chain Integrity, Provenance and Tamper-Evidence Audit

## Purpose
Read-only validation of evidence provenance, SHA-256 digest shape, manifest membership, custody transfer continuity, versioning and supersession.

## Version 1 register
Root requires `schemaVersion: 1` and arrays:
- `evidence[]`: unique `id`, `sourceId`, `sourceType`, `collectionMethod`, `collector`, `reference`, SHA-256 `digest`, `integrityAlgorithm` (SHA-256), UTC `collectedAt`, positive integer `version`, optional `manifestId`, optional `supersedesId`, optional `retentionClass`.
- `manifests[]`: unique `id`, `createdBy`, UTC `createdAt`, non-empty `evidenceIds[]`, SHA-256 `digest`, `status` (`draft` or `sealed`), and `sealReference` when sealed.
- `custodyEvents[]`: unique `id`, `evidenceId`, UTC `occurredAt`, `fromCustodian`, `toCustodian`, `transferReference`.

All timestamps must be ISO-8601 UTC values ending in Z. Digests are checked for 64-character hexadecimal SHA-256 form; the script does not recalculate digests over external source bytes.

## Checks
- Evidence provenance fields and collection chronology.
- SHA-256 digest and algorithm declarations.
- Manifest references, membership, duplicate entries and sealed-manifest references.
- Custody event references and sender-to-recipient continuity.
- Evidence version monotonicity and supersession chronology.
- Source identity changes during supersession are flagged for review.
- Missing custody history and incomplete retention metadata are warnings.

## CLI
```sh
node scripts/phase255-governance-evidence-provenance-audit.mjs --input <register.json> [--output <report.json>]
node scripts/phase255-governance-evidence-provenance-audit.mjs --self-test
```
Exit codes: 0 PASS, 1 BLOCKED, 2 invalid invocation, path or JSON.

## Assurance boundary
The evaluator inspects supplied JSON only. It does not retrieve source artifacts, hash external files, validate digital signatures, verify custody identities, or prove a manifest was cryptographically sealed. PASS means the supplied records satisfy structural checks, not that evidence authenticity is independently established.
