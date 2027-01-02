# Phase100 — Recovery Readiness Gate

## Purpose
Evaluate whether the verified Phase99 restore drill is supported by current recovery-readiness evidence and independent acceptance authorization. This is an evidence gate only; it does not execute a recovery or restore.

## Required evidence
- Accepted Phase99 report and exact report SHA-256.
- Readiness attestation bound to the Phase99 report, archive ID and drill ID.
- Five reviewed controls: restore procedure, named recovery owner, current contacts, available dependencies and documented recovery objectives.
- Recovery owner distinct from the restore-drill operator; recovery contact, objective, RTO and RPO recorded.
- Separate reviewer authorization bound to both evidence hashes and archive ID, current for no more than 24 hours, independent from recovery owner and drill operator.

## Run
```bash
node --check scripts/phase100-recovery-readiness-gate.mjs
node scripts/phase100-recovery-readiness-gate.mjs --self-test
node scripts/phase100-recovery-readiness-gate.mjs --phase99 artifacts/phase99/restore-drill-report.json --attestation artifacts/phase100/readiness-attestation.json --authorization artifacts/phase100/readiness-authorization.json --out artifacts/phase100/readiness-report.json
```

## Boundary
Outputs `RECOVERY_READINESS_CONFIRMED` or `RECOVERY_READINESS_REJECTED`. A passing report does not authorize recovery execution. The verifier never restores files, writes to production, mutates archives or changes runtime state.
