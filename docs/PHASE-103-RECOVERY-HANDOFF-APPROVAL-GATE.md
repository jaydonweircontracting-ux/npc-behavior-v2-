# Phase103 — Recovery Handoff Approval and Final Safety Interlock

## Purpose
Verify a final, time-limited handoff approval receipt against the exact Phase102 preflight report. This is a review/evidence gate only: it does not authorize recovery execution, invoke an executor, mutate an archive, write production or alter runtime state.

## Inputs
- Phase102 report with `RECOVERY_EXECUTION_PREFLIGHT_READY`.
- Final approval receipt bound to the Phase102 report hash, request, archive, drill, target identity, runbook, rollback and backup evidence.
- Final approver identity, distinct from execution operator, recovery owner and rollback lead.
- Separate authorization reference and hash matching the authorization hash in Phase102.
- Explicit false flags for execution enablement/invocation, production execution, archive mutation and runtime mutation.

## Acceptance
- Phase102 is clean and all authority flags remain restrictive.
- Receipt identities and hashes exactly match the Phase102 report.
- Four operational/review roles are distinct.
- Receipt decision is `APPROVE_RECOVERY_HANDOFF`, scope is `FINAL_RECOVERY_HANDOFF_REVIEW`, and approval is current for no more than 24 hours.
- `executionEnabled=false`, `recoveryExecutionAuthorized=false`, and `manualExecutionInvocationRequired=true`.

## Run
```bash
node --check scripts/phase103-recovery-handoff-approval-gate.mjs
node scripts/phase103-recovery-handoff-approval-gate.mjs --self-test
node scripts/phase103-recovery-handoff-approval-gate.mjs --phase102 artifacts/phase102/preflight-report.json --receipt artifacts/phase103/final-approval-receipt.json --out artifacts/phase103/handoff-approval-report.json
```

## Boundary
Outputs `RECOVERY_HANDOFF_APPROVAL_READY` or `RECOVERY_HANDOFF_APPROVAL_BLOCKED`. A ready result confirms only that the handoff evidence is internally consistent. Actual recovery requires a separate manual process and approval. No execution interface is implemented.
