# Phase161 — Governance Recovery Exercise Findings and Remediation Review Audit

## Purpose
Audit archive recovery exercise outcomes, ensure every failed or degraded scenario has an accountable corrective action, and verify closed actions have independent successful retests and closure approval. This is a read-only review.

## Inputs
- Clean Phase160 recovery-readiness report and exact SHA-256.
- Recovery exercise scenarios with unique IDs, outcome, timestamp, evidence reference, and hash.
- Corrective actions for all failed/degraded scenarios with owner, due date, severity, remediation evidence, and status.
- Independent retest, verifier, and closure approval evidence for closed actions.
- Two independent, attested reviewers separated from action owners and verifiers.
- Recent completion timestamp and explicit no-remediation/no-live-restore/no-mutation/no-execution flags.

## Run
```bash
node --check scripts/phase161-recovery-exercise-review-audit.mjs
node scripts/phase161-recovery-exercise-review-audit.mjs --self-test
node scripts/phase161-recovery-exercise-review-audit.mjs --recoveryReport artifacts/phase160/archive-recovery-readiness-report.json --exerciseRecord artifacts/phase161/recovery-exercise-record.json --out artifacts/phase161/recovery-exercise-review-report.json
```

## Boundary
A clean result verifies exercise and remediation evidence only. It does not execute corrective actions, restore archives, change backups, mutate records, send notifications, execute workloads, or change production/runtime state.
