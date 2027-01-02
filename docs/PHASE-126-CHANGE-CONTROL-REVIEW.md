# Phase126 — Change-Control Approval Separation and Evidence Integrity Audit

## Purpose
Independently review the exact Phase125 change-control plan and its source report. Verify hash continuity, scope, reviewer separation, residual-risk acknowledgement, and the non-execution boundary. This phase does not approve operational execution.

## Inputs
- Clean Phase125 report with `GOVERNANCE_CHANGE_CONTROL_PLAN_READY_NOT_EXECUTED`.
- The original change-plan record, whose SHA-256 must match the hash embedded in Phase125.
- Review record bound to both exact file hashes and matching plan, authorization, packet, policy, scope, and rollback-plan identities.
- Two distinct independent reviewers with CHANGE_CONTROL_AUTHORITY and INDEPENDENT_RISK_REVIEWER roles; neither may be a Phase125 plan owner.
- A bounded review decision, timestamp, and residual-risk statement.
- Explicit false execution, renewal, policy-change, archive-mutation, deletion, production-write, and runtime flags.

## Run
```bash
node --check scripts/phase126-change-control-review.mjs
node scripts/phase126-change-control-review.mjs --self-test
node scripts/phase126-change-control-review.mjs --planReport artifacts/phase125/change-control-plan-report.json --plan artifacts/phase125/change-control-plan.json --review artifacts/phase126/change-control-review.json --out artifacts/phase126/change-control-review-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_CHANGE_CONTROL_PLAN_REVIEWED` or `GOVERNANCE_CHANGE_CONTROL_PLAN_REVIEW_BLOCKED`. REVIEWED means only that the review record is structurally valid and bound to the exact plan. It is not an execution authorization. No renewal, policy change, archive write, deletion, deployment, or runtime action is performed or enabled.
