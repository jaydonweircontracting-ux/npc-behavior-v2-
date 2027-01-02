# Phase95 — Archive Continuity and Retention Audit

## Purpose

Evaluate append-only archive-generation history after Phase94 has verified the current archive's file integrity.

## Inputs

- Phase94 report with `EVIDENCE_ARCHIVE_INTEGRITY_VERIFIED`, no findings and a read-only authority boundary.
- Continuity ledger binding the exact Phase94 report hash and current archive ID.
- Ordered generation records with unique generation/archive IDs, manifest and Phase93 receipt hashes, prior-manifest linkage, storage reference, owner, retention policy and future retention deadline.
- Every generation must explicitly declare append-only behavior, zero deleted/replaced artifacts and no superseded generation.
- History completeness declaration with zero missing generations and unexplained gaps.

## Run

```bash
node --check scripts/phase95-archive-continuity-audit.mjs
node scripts/phase95-archive-continuity-audit.mjs --self-test
node scripts/phase95-archive-continuity-audit.mjs \
  --phase94 artifacts/phase94/archive-audit.json \
  --continuity archive/continuity.json \
  --out artifacts/phase95/continuity-report.json
```

Accepted status: `ARCHIVE_CONTINUITY_CONFIRMED`. Otherwise: `ARCHIVE_CONTINUITY_REJECTED`.

## Authority boundary

This tool evaluates supplied evidence only. It does not append, delete, replace, move, upload or retain artifacts, enforce policy, send alerts, sign off, deploy or mutate runtime.
