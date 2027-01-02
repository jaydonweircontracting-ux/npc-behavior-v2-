# Phase207 — Governance Policy Change Impact and Version Migration Audit

## Purpose
Assess policy revision changes before adoption. The audit compares immutable previous/current policy snapshots, checks requirement additions/removals/content changes, verifies impact assessments across controls/tests/evidence, and validates required migrations with independent completion, compatibility, and rollback evidence.

## Inputs
- Current and previous policy snapshots: schema version 1, matching policy ID, distinct revisions, ordered effective dates, unique requirement IDs, valid 64-character hexadecimal SHA-256 content digests, and read-only attestations.
- Impact register: exact added/removed requirement inventory and per-requirement control, test, and evidence impact assessments. Assessments require references, SHA-256 digests, and explicit completion.
- Migration register: required migration IDs and revision-bound plans/results. Each migration requires an owner, completed state, plan and result digests, rollback reference/digest, independent verifier, compatibility verification, rollback verification, and no detected data loss.

Changed requirements include additions, removals, and content-digest changes. Superseded references must be resolved. Deprecations must include a replacement and a future sunset date. Missing impact or migration records, revision drift, incomplete verification, and mutation are blocked.

## Run
```bash
node --check scripts/phase207-governance-policy-change-migration-audit.mjs
node scripts/phase207-governance-policy-change-migration-audit.mjs --self-test
node scripts/phase207-governance-policy-change-migration-audit.mjs --current <current.json> --previous <previous.json> --impact <impact.json> --migration <migration.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid migration, missing impact, malformed impact digest (not-a-sha), missing migration, self-verification, failed rollback verification, mutation, and unresolved superseded references.

Self-tests also reject malformed SHA-256 values such as `not-a-sha` across requirement, impact-assessment, migration-plan, migration-result, rollback, and observed-result digests.

## Authority boundary
Success is `GOVERNANCE_POLICY_CHANGE_MIGRATION_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_POLICY_CHANGE_MIGRATION_BLOCKED`. This audit is read-only and does not modify policy snapshots, control registers, tests, evidence, production, or runtime state.
