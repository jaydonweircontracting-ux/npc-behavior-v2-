# Phase197 — Governance Schema Drift and Compatibility Audit

## Purpose
Detect governance contract drift between an explicitly versioned baseline schema and a current schema. The audit blocks required-field removal, incompatible field-type changes, stale review attestations, unversioned schema changes, and unreviewed or mutating changes.

## Contract
Both inputs use schema version 1 and the same contract ID. Each provides an integer contract version, a field-name-to-type map, and required-field list. The current contract must retain every baseline field and required field with its original type. Additions are allowed only with a version increment. The current schema must have a read-only attestation and a review timestamp no older than 30 days.

## Run
```bash
node --check scripts/phase197-governance-schema-drift-compatibility-audit.mjs
node scripts/phase197-governance-schema-drift-compatibility-audit.mjs --self-test
node scripts/phase197-governance-schema-drift-compatibility-audit.mjs --baseline <baseline-schema.json> --current <current-schema.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover a compatible contract and negative cases for required-field removal, type changes, stale review, unversioned additions, and mutation.

## Authority boundary
The result is either `GOVERNANCE_SCHEMA_COMPATIBILITY_VERIFIED_READ_ONLY` or `GOVERNANCE_SCHEMA_COMPATIBILITY_BLOCKED`. The audit reports drift; it does not migrate, repair, rewrite, deploy, or otherwise mutate schemas or runtime state.
