# Phase160 — Governance Evidence Archive Recovery and Disaster-Restoration Readiness Audit

## Purpose
Verify independent backup integrity, recovery dependencies, recovery roles, and simulated restoration against declared RTO/RPO objectives. No live archive restoration is performed.

## Inputs
- Clean Phase159 retention/custody report and exact hash-bound archive manifest.
- One independent, immutable, integrity-verified backup for every retained evidence item, checked within 90 days.
- One successful restore simulation per archive item, matching the source SHA-256 and meeting declared RTO/RPO.
- Recovery dependencies and authorized recovery roles with evidence references/hashes.
- Independent observers separated from recovery roles and backup custodians/verifiers.
- Recent test timestamp and explicit no-live-restore/no-overwrite/no-mutation/no-execution flags.

## Run
```bash
node --check scripts/phase160-archive-recovery-readiness-audit.mjs
node scripts/phase160-archive-recovery-readiness-audit.mjs --self-test
node scripts/phase160-archive-recovery-readiness-audit.mjs --retentionReport artifacts/phase159/evidence-retention-custody-report.json --archiveManifest artifacts/phase159/governance-evidence-archive-manifest.json --recoveryPlan artifacts/phase160/archive-recovery-plan.json --out artifacts/phase160/archive-recovery-readiness-report.json
```

## Boundary
A clean result verifies backup and tabletop restoration evidence only. It does not access or restore protected payloads, overwrite source data, alter backups, change retention controls, mutate archives, send notifications, execute workloads, or change production/runtime state.
