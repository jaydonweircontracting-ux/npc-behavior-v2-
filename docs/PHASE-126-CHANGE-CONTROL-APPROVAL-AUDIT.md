# Phase126 — Change-Control Approval Separation and Evidence Integrity Audit

## Purpose
Verify independent human approval of the exact Phase125 change-control plan. Approval evidence is not execution authorization. This phase performs no operational change.

## Inputs
- The Phase125 plan report must explicitly assert `executionEnabled=false`; the Phase126 approval record itself must explicitly assert `executionAuthorized=false`, `executionEnabled=false`, and `executionInvoked=false`.
- The approval record must retain all execution/mutation flags as false; approval is not execution permission.
- A clean Phase125 `GOVERNANCE_CHANGE_CONTROL_PLAN_READY_NOT_EXECUTED` report, bound by exact SHA-256.
- Matching plan, authorization, packet, policy, and RETENTION_RENEWAL_ONLY scope identifiers.
- The exact plan-record hash carried by Phase125.
- Two distinct CHANGE_CONTROL_AUTHORITY and INDEPENDENT_APPROVER attestations. Neither approver may be a Phase125 change-plan owner.
- A bounded approval expiry and human approval reference.
- Explicit pending-separate-execution-authorization status and false execution/mutation flags.

## Run
```bash
node --check scripts/phase126-change-control-approval-audit.mjs
node scripts/phase126-change-control-approval-audit.mjs --self-test
node scripts/phase126-change-control-approval-audit.mjs --planReport artifacts/phase125/change-control-plan-report.json --approval artifacts/phase126/change-control-approval.json --out artifacts/phase126/change-control-approval-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_CHANGE_CONTROL_APPROVAL_VERIFIED_NOT_EXECUTED` or `GOVERNANCE_CHANGE_CONTROL_APPROVAL_BLOCKED`. Verification establishes only that the supplied approval record is structurally bound to the reviewed plan. It does not establish legal or organizational authority, authorize execution, or change retention policy. No renewal, archive mutation, deletion, deployment, or runtime action is performed or enabled.
