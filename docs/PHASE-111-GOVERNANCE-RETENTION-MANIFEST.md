# Phase111 — Governance Evidence Retention and Archive Manifest Audit

## Purpose
Audit a declared retention manifest for the exact Phase110 ledger-seal report. The gate checks retention policy metadata, artifact inventory uniqueness, immutable declarations and archive-integrity controls. It does not create, copy, move, lock, delete or modify an archive.

## Inputs
- Phase110 report with `GOVERNANCE_EVIDENCE_LEDGER_SEALED`, clean findings and all execution/mutation flags false.
- Retention manifest bound to the exact Phase110 report SHA-256 and seal ID.
- Explicit policy ID, `GOVERNANCE_AUDIT_EVIDENCE` class and retention period from 365 to 36,500 days.
- At least eight artifact records, each with unique artifact ID, logical path and SHA-256, positive byte size, media type, source phase and immutable declaration.
- Append-only, overwrite-prohibited and deletion-prohibited declarations; SHA-256 integrity declaration.
- Consistent retention start/end timestamps and non-future manifest/review timestamps.
- Explicit false archive mutation and execution flags.

## Run
```bash
node --check scripts/phase111-governance-retention-manifest.mjs
node scripts/phase111-governance-retention-manifest.mjs --self-test
node scripts/phase111-governance-retention-manifest.mjs --sealReport artifacts/phase110/ledger-seal-report.json --manifest artifacts/phase111/retention-manifest.json --out artifacts/phase111/retention-audit-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_EVIDENCE_RETENTION_MANIFEST_ACCEPTED` or `GOVERNANCE_EVIDENCE_RETENTION_MANIFEST_BLOCKED`. Acceptance validates only the supplied manifest claims and hash binding. It does not verify that the archive exists, independently hash archived bytes, enforce storage immutability, or prove legal retention compliance. No archive, production or runtime mutation occurs.
