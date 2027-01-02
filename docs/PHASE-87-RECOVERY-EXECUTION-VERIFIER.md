# Phase87 — Recovery Execution Receipt and Post-Recovery Verification

## Purpose

Verify that a separately authorized recovery execution was recorded against the exact Phase86-approved recovery package, and that a fresh independent observation confirms the intended rollback target is now served and healthy.

## Inputs

- Phase86 readiness report with status `RECOVERY_PACKAGE_READY_FOR_SEPARATE_EXECUTION_REVIEW`.
- Separate execution authorization: `AUTHORIZE_RECOVERY_EXECUTION`, exact readiness hash, recovery package hash and recovery ID, authorizer and a current validity window no longer than 24 hours.
- Execution receipt: recovery ID, execution ID, operator, environment, success flag, start/completion times, execution-log and operator-attestation hashes, and exact recovery artifact hash.
- Post-recovery observation: matching recovery/execution IDs, freshness limit, verified served commit/runtime/build identity, endpoint availability, zero page errors/rejections/crashes, at least three passing smoke tests with evidence hashes, and probe/served-artifact/monitoring hashes.

## Run

```bash
node --check scripts/phase87-recovery-execution-verifier.mjs
node scripts/phase87-recovery-execution-verifier.mjs --self-test
node scripts/phase87-recovery-execution-verifier.mjs \
  --readiness artifacts/phase86/recovery-readiness.json \
  --authorization artifacts/phase87/execution-authorization.json \
  --receipt artifacts/phase87/execution-receipt.json \
  --observation artifacts/phase87/post-recovery-observation.json \
  --out artifacts/phase87/recovery-verification.json
```

Accepted status: `RECOVERY_EXECUTION_AND_POST_RECOVERY_VERIFIED`. Otherwise: `RECOVERY_EXECUTION_VERIFICATION_REJECTED`.

## Authority boundary

Phase87 is an evidence auditor. It does not execute recovery, roll back, deploy, contact production, send notifications, authorize execution or mutate runtime. A passing report verifies supplied receipt and observation evidence; it does not independently query the hosting provider. Actual execution remains a separate controlled operator action.
