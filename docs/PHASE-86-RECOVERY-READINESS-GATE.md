# Phase86 — Recovery Package Readiness Gate

## Purpose

Validate the completeness and provenance of a proposed recovery/rollback package after a Phase83 incident record and Phase84 alert decision. Confirm that backup, rollback target, dry-run and post-recovery smoke evidence exist before a separate execution review.

## Inputs

- Phase83 incident ledger and Phase84 alert-plan outputs.
- Recovery package: unique ID, environment, owner, preparation time, rollback target commit/runtime/build, package location and SHA-256 hashes for package, runbook, smoke plan and backup evidence.
- Validation evidence: verified backup and target, successful dry run, defined post-recovery smoke plan, operator and timestamp.
- Separate authorization with `AUTHORIZE_RECOVERY_READINESS_REVIEW`, exact incident-ledger hash and recovery-package hash, and a current validity window no longer than 24 hours.

## Run

```bash
node --check scripts/phase86-recovery-readiness-gate.mjs
node scripts/phase86-recovery-readiness-gate.mjs --self-test
node scripts/phase86-recovery-readiness-gate.mjs \
  --ledger artifacts/phase83/incident-ledger.json \
  --alert-plan artifacts/phase84/alert-plan.json \
  --recovery artifacts/phase86/recovery-package.json \
  --authorization artifacts/phase86/readiness-authorization.json \
  --out artifacts/phase86/recovery-readiness.json
```

Ready status: `RECOVERY_PACKAGE_READY_FOR_SEPARATE_EXECUTION_REVIEW`. Otherwise: `RECOVERY_PACKAGE_NOT_READY`.

## Authority boundary

Phase86 is a readiness audit only. It does not execute recovery, roll back, deploy, mutate runtime, contact production, send notifications, commit or merge. A passing report is not execution authorization; a separate explicit decision and controlled operator action remain mandatory.
