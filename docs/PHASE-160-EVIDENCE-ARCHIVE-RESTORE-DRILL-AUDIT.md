# Phase160 — Evidence Archive Restore-Drill Audit

## Purpose
Audit whether every retained governance evidence item can be restored with its original SHA-256 into an isolated, non-production target, with recovery objectives met and no source/archive mutation.

## Inputs
- Clean Phase159 evidence-retention and custody report, bound by exact SHA-256.
- Complete one-to-one restore test inventory for every archived evidence entry.
- Matching source/restored hashes, integrity PASS, timestamped restore evidence, and isolated target declarations.
- Recovery point and recovery time objectives, verified restore procedure, and rollback evidence.
- Current independent reviewers distinct from restore operators and approvers.
- Explicit read-only/no-promotion/no-production-write/no-runtime-mutation flags.

## Run
```bash
node --check scripts/phase160-evidence-archive-restore-drill-audit.mjs
node scripts/phase160-evidence-archive-restore-drill-audit.mjs --self-test
node scripts/phase160-evidence-archive-restore-drill-audit.mjs --custodyReport artifacts/phase159/evidence-retention-custody-report.json --restoreManifest artifacts/phase160/evidence-archive-restore-manifest.json --out artifacts/phase160/evidence-archive-restore-report.json
```

## Negative cases
The self-test blocks a mismatched Phase159 hash, incomplete restore inventory, restored-hash mismatch, production target, recovery-time-objective breach, and source-evidence mutation.

## Boundary
This audit verifies supplied recovery evidence only. It does not restore or promote artifacts, change archive contents or retention locks, authorize production operations, or mutate runtime state.
