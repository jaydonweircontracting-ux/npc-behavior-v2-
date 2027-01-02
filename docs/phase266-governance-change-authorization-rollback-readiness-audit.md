# Phase266 — Governance Change Authorization, Deployment and Rollback Readiness Audit

## Purpose

Read-only assurance review of change records for approval authority, pre-deployment testing, rollback preparation, communications and post-implementation review.

## Input

The JSON document must contain a top-level `changes` array. Each change record supports:

- `changeId`, `requestedBy`, `changeType`, `riskLevel`, `affectedServices`, `status`
- `approvedBy`, `approvedAt`, `scheduledAt`, `implementedAt`
- `testing`: `plan`, `evidence`, `outcome` (must be pass/passed for implemented changes)
- `rollback`: `plan`, `owner`, `testedAt`, `evidence`
- `communication`: `audience`, `evidence`
- `postImplementationReview`: `owner`, `dueDate`
- `emergency`: boolean; emergency records additionally use `retrospective.approvedAt`, `reviewer`, and `evidence`.

Optional `policy.emergencyRetrospectiveDays` sets the permitted number of calendar days between implementation and retrospective review; default is 2.

## Run

```sh
node scripts/phase266-governance-change-authorization-rollback-readiness-audit.mjs --self-test
node scripts/phase266-governance-change-authorization-rollback-readiness-audit.mjs --input path/to/change-register.json
node scripts/phase266-governance-change-authorization-rollback-readiness-audit.mjs --input path/to/change-register.json --output path/to/change-audit.json
```

Input and output paths are confined to the repository root.

## Checks

- Missing/duplicate change identifiers and incomplete change scope.
- Missing approvals and requester/approver self-approval.
- Non-emergency implementation before approval.
- Missing pre-deployment test plan, evidence or passing outcome.
- Incomplete rollback plan, ownership, test date or evidence.
- Missing communication evidence and unscheduled post-implementation review.
- Missing or late emergency retrospective.
- Unsupported lifecycle status values.

## Results and exit codes

The JSON report contains `schemaVersion: 1`, `readOnly: true`, `mutated: false`, status, counts and issue details.

- `PASS`: no findings.
- `REVIEW`: findings exist but none are high or critical.
- `BLOCKED`: at least one high or critical finding.
- Exit `0`: PASS or REVIEW; `1`: BLOCKED; `2`: invalid invocation, input or path.

## Assurance boundary

This evaluator relies on supplied change-register fields. It cannot independently verify approvals, test execution, rollback effectiveness, communication delivery, deployment state or emergency necessity. Confirm source evidence, approval delegation, change policy and risk-specific controls with accountable change and service owners. It does not execute, approve, deploy or roll back changes.
