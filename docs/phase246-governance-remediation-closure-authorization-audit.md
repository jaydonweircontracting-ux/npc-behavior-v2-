# Phase246 — Governance Remediation Closure Authorization and Separation-of-Duties Audit

## Purpose
Read-only audit of closure approval authority, quorum, independent review, and segregation-of-duties constraints.

## Input registers
Each register requires `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.
- Remediations: `id`, `status`, `ownerId`, `requesterId`, `closedAt`.
- Approvals: `id`, `remediationId`, `approverId`, `decision` (approve/reject), `decidedAt`, `rationale`, `evidenceRef`; optional `independentReviewer`.
- People: `id`, `active`.
- Policy: `minimumApprovals`, `requireDistinctApprovers`, `prohibitOwnerApproval`, `prohibitRequesterApproval`, `requireIndependentReviewer`.

The audit checks approval quorum, rejection conflicts, approver identity and activity, self-approval, requester conflicts, independent-review assertion, and approval/closure chronology.

## Run
```sh
node scripts/phase246-governance-remediation-closure-authorization-audit.mjs --self-test
node scripts/phase246-governance-remediation-closure-authorization-audit.mjs --remediations governance/phase246-remediations.json --approvals governance/phase246-approvals.json --people governance/phase246-people.json --policy governance/phase246-policy.json --now 2027-01-01T12:00:00Z --out reports/phase246-audit.json
```
Exit codes: 0 no blockers, 2 blocked audit, 1 input/execution error. Paths restricted to repository.

## Assurance boundary
The utility evaluates supplied records only. It does not authenticate approver authority, collect signatures, approve closure, or mutate remediation status. Verify source identity and signature validity independently; run syntax checks, self-tests, independent review, and deployment separately.
