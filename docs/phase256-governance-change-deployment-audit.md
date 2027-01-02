# Phase256 — Governance Change Approval, Deployment and Post-Deployment Verification Audit

## Purpose
Read-only review of change request completeness, approval authority, deployment traceability, rollback records and independent post-deployment verification.

## Version 1 register
Root requires `schemaVersion: 1` and arrays:
- `changes[]`: unique `id`, `title`, `description`, `requester`, `riskLevel` (`low`, `medium`, `high`, `critical`), `status`, UTC `requestedAt`, `scope`, `rollbackPlan`, optional `implementationWindow`.
- `approvals[]`: unique `id`, `changeId`, `approver`, `decision` (`approved`, `rejected`, `conditional`), UTC `decidedAt`, `rationale`, `evidenceReference`.
- `deployments[]`: unique `id`, `changeId`, UTC `startedAt` and `completedAt`, `environment`, `operator`, `artifactReference`, `result` (`succeeded`, `failed`, `rolled_back`, `partial`).
- `verifications[]`: unique `id`, `deploymentId`, `verifier`, `method`, `evidenceReference`, UTC `verifiedAt`, `result` (`pass`, `fail`, `inconclusive`).

## Checks
- Change request fields, risk classification and lifecycle status.
- Approval traceability and requester/approver separation of duties.
- Deployment linkage, chronological window, environment, operator and artifact reference.
- Approved state before deployment.
- Independent verification after deployment completion.
- Successful deployment must have verification; failed verification conflicts with a success result.
- Implemented/closed changes require deployment evidence; failed/partial deployment without rollback is warned.

## CLI
```sh
node scripts/phase256-governance-change-deployment-audit.mjs --input <register.json> [--output <report.json>]
node scripts/phase256-governance-change-deployment-audit.mjs --self-test
```
Exit codes: 0 PASS, 1 BLOCKED, 2 invalid invocation, path or JSON.

## Assurance boundary
The evaluator reads supplied JSON only. It does not authorize changes, invoke deployment systems, validate artifact contents, perform rollback, or prove production health. PASS indicates structural register consistency only.
