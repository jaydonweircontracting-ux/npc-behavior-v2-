# Phase94 — Evidence Archive Integrity Audit

## Purpose

Verify an existing release evidence archive manifest against the final Phase93 operational closure receipt and the bytes actually present under a supplied archive root.

## Required manifest fields

- Unique archive ID and exact Phase93 closure receipt SHA-256.
- Creation time, future retention deadline, retention policy, owner and storage reference.
- Artifact entries with unique relative paths, role, SHA-256 and byte size.
- Required roles: `phase90-report`, `phase91-report`, `phase92-report`, `phase93-receipt`.

## Run

```bash
node --check scripts/phase94-evidence-archive-integrity-audit.mjs
node scripts/phase94-evidence-archive-integrity-audit.mjs --self-test
node scripts/phase94-evidence-archive-integrity-audit.mjs \
  --phase93 artifacts/phase93/final-closure-receipt.json \
  --manifest archive/manifest.json \
  --archive-root archive \
  --out artifacts/phase94/archive-audit.json
```

Accepted status: `EVIDENCE_ARCHIVE_INTEGRITY_VERIFIED`. Otherwise: `EVIDENCE_ARCHIVE_INTEGRITY_REJECTED`.

## Authority boundary

The tool audits an existing archive only. It does not create, upload, move, delete or retain files, enforce retention policy, execute sign-off, deploy, roll back or mutate runtime.
