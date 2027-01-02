# Phase101 — Recovery Execution Review Gate

## Purpose
Evaluate a separately authorized recovery-execution request after Phase100 recovery readiness has been confirmed. This verifier creates only a review decision; it never executes recovery, restores files, writes production or mutates an archive.

## Inputs
- Phase100 report with status `RECOVERY_READINESS_CONFIRMED`, exact report hash and unchanged authority boundaries.
- Execution request bound to the Phase100 hash, archive ID, drill ID and recovery owner.
- Request identifies a disaster-recovery or isolated-staging target, runbook reference/hash, target identity/hash, execution operator, drill operator, rollback lead and a short request window.
- Separate authorization bound to the exact Phase100 and request hashes, archive/drill/request IDs and target environment.

## Acceptance requirements
- Production execution, archive mutation and runtime mutation must not be requested by this review.
- Execution operator must differ from recovery owner and drill operator; rollback lead must be named and distinct from the operator.
- Reviewer must be independent from execution operator, recovery owner, drill operator and rollback lead.
- Authorization scope is exactly `RECOVERY_EXECUTION_REVIEW`, expires within 24 hours and is current at evaluation.
- Request itself must be current and expire within 24 hours.

## Run
```bash
node --check scripts/phase101-recovery-execution-review-gate.mjs
node scripts/phase101-recovery-execution-review-gate.mjs --self-test
node scripts/phase101-recovery-execution-review-gate.mjs --phase100 artifacts/phase100/readiness-report.json --request artifacts/phase101/execution-request.json --authorization artifacts/phase101/execution-review-authorization.json --out artifacts/phase101/execution-review-report.json
```

## Output and safety boundary
Outputs `RECOVERY_EXECUTION_REVIEW_READY` or `RECOVERY_EXECUTION_REVIEW_BLOCKED`. Even a ready result does not authorize execution: a separate manual execution approval is required. The verifier has no execution adapter and never performs recovery, archive mutation, production writes, deployment or runtime changes.
