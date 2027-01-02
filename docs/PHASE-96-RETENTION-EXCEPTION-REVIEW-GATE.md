# Phase96 — Retention Exception Review Gate

## Purpose

Evaluate a complete retention-exception register after Phase95 confirms archive continuity. Require a separate reviewer authorization bound to the exact continuity report and exception-register hashes.

## Required inputs

- Phase95 report with `ARCHIVE_CONTINUITY_CONFIRMED`, zero findings and no archive mutation.
- Exception register bound to the Phase95 report and same archive ID.
- Unique exception IDs, reason, affected artifact role, owner, future review deadline and disposition (`HOLD`, `REVIEW` or `RETAIN`).
- Every exception must explicitly prohibit deletion and replacement requests; register completeness, unresolved count and unexplained count must reconcile.
- Current `AUTHORIZE_RETENTION_EXCEPTION_REVIEW` authorization from an approver distinct from the register owner.

## Run

```bash
node --check scripts/phase96-retention-exception-review-gate.mjs
node scripts/phase96-retention-exception-review-gate.mjs --self-test
node scripts/phase96-retention-exception-review-gate.mjs \
  --phase95 artifacts/phase95/continuity-report.json \
  --exceptions archive/retention-exceptions.json \
  --authorization artifacts/phase96/review-authorization.json \
  --out artifacts/phase96/exception-review.json
```

Accepted status: `RETENTION_EXCEPTION_REVIEW_READY`. Otherwise: `RETENTION_EXCEPTION_REVIEW_BLOCKED`.

## Authority boundary

This is review readiness only. It does not approve exceptions, delete or replace artifacts, change archive contents, enforce retention, send alerts, sign off, deploy or mutate runtime.
