# Phase181 — Governance Decision Implementation Control Audit

## Purpose and boundary
Independently audit a governance action performed by a separately authorized executor after a traceable Phase180 decision. The audit verifies decision linkage, delegated authority, exact scope/operation/target, preconditions, execution result, replay protection, reconciliation and post-execution independent review. It never performs or repeats the action.

## Required evidence
- Phase180 traceability report with exact verified status and zero findings.
- The original approved decision record, including decision ID, approval ID, scope, authorized operation/target and decision timestamp.
- A separately recorded execution result with unique execution ID and idempotency key, executor and preparer identities, timestamp, operation and target, condition/precondition evidence, success result, reconciliation evidence, and no-replay attestations.
- A current authorization record for the executor, hash-bound to its source file, explicitly active/authorized/independent and scoped to the same operation and target.
- At least two independent, attested post-execution reviewers, distinct from executor and preparer, with hash-bound evidence.
- Explicit attestations that this audit did not execute the action, mutate records, send notifications or write to production/runtime.

All input files must reside within the repository and are hashed from their actual bytes. The execution must match the exact authorized decision and must not be replayed or duplicated.

## Execution
```bash
node --check scripts/phase181-governance-decision-implementation-control-audit.mjs
node scripts/phase181-governance-decision-implementation-control-audit.mjs --self-test
node scripts/phase181-governance-decision-implementation-control-audit.mjs --phase180Report <phase180-report.json> --decisionRecord <decision.json> --executionRecord <execution.json> --authorizationEvidence <executor-authorization.json> --out <report.json>
```

Self-tests cover valid execution, wrong target, unauthorized executor, failed execution, replay, reviewer/executor overlap and attempted audit action invocation.

## Interpretation
A verified result means the supplied implementation evidence is internally consistent with the approved decision and authorization records. It is not an instruction to execute an action or a substitute for governance judgment. Any missing, mismatched, stale, unauthorized or failed evidence blocks verification.
