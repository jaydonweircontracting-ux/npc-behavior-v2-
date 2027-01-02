# Phase114 — Archive Recovery Rehearsal Readiness

## Purpose
Audit a bounded, documentation-only archive recovery rehearsal plan against the exact Phase113 cross-archive consistency report. This phase checks that an operator and independent reviewer can walk through source identification, copy selection, digest comparison, decision recording, and safe abort without actually restoring or modifying anything.

## Required safeguards
- Exact SHA-256 binding to a clean Phase113 report.
- Distinct operator and reviewer roles and a timestamped plan.
- Exactly five ordered, documented-only steps with execution, write, and runtime-touch permissions disabled.
- Explicit abort-on-mismatch, stop-and-preserve rollback semantics, no automatic fallback, and no credential collection.
- Approval reference clearly disclaimed as execution, production, and archive-mutation authorization.

## Run
```bash
node --check scripts/phase114-archive-rehearsal-readiness.mjs
node scripts/phase114-archive-rehearsal-readiness.mjs --self-test
node scripts/phase114-archive-rehearsal-readiness.mjs --crossArchiveReport artifacts/phase113/cross-archive-report.json --plan artifacts/phase114/rehearsal-plan.json --out artifacts/phase114/rehearsal-readiness-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_ARCHIVE_REHEARSAL_PLAN_READY` or `GOVERNANCE_ARCHIVE_REHEARSAL_PLAN_BLOCKED`. Ready means the written rehearsal plan meets the checks; it does not mean a restore was attempted, tested, authorized, or successful. The verifier performs no recovery, archive mutation, production write, credential collection, or runtime execution.
