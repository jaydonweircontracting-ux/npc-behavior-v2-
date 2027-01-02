# Phase102 — Recovery Execution Authorization and Preflight Gate

## Purpose
Verify a separate recovery-execution authorization and complete preflight evidence after Phase101 review readiness. This gate does not execute recovery or enable an execution adapter.

## Inputs
- Phase101 report with status `RECOVERY_EXECUTION_REVIEW_READY`.
- Preflight record bound to the exact Phase101 report, request, archive, drill and target environment.
- Six reviewed controls: backup integrity, target capacity, runbook review, rollback plan, recovery contacts and approved change window.
- Exact target, runbook, rollback and backup references with SHA-256 hashes.
- Separate authorization with scope `RECOVERY_EXECUTION`, bound to Phase101 and preflight hashes and all target identities.

## Acceptance
- Authorizer is independent from execution operator, recovery owner and rollback lead.
- Authorization is current and no longer than 24 hours.
- Change window is explicitly approved, current and no longer than 24 hours.
- Production execution, archive mutation and runtime mutation flags remain false.
- Authorization must explicitly keep `executionEnabled=false`.

## Run
```bash
node --check scripts/phase102-recovery-execution-preflight-gate.mjs
node scripts/phase102-recovery-execution-preflight-gate.mjs --self-test
node scripts/phase102-recovery-execution-preflight-gate.mjs --phase101 artifacts/phase101/execution-review-report.json --preflight artifacts/phase102/recovery-preflight.json --authorization artifacts/phase102/execution-authorization.json --out artifacts/phase102/preflight-report.json
```

## Boundary
Outputs `RECOVERY_EXECUTION_PREFLIGHT_READY` or `RECOVERY_EXECUTION_PREFLIGHT_BLOCKED`. A ready report is an evidence decision only and does not authorize or perform an actual recovery. No restore, deployment, production write, archive mutation or runtime change is performed.
