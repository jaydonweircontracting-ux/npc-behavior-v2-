# Phase240 — Governance Evidence Verification Failure Escalation, Remediation Ownership and Closure Audit

## Purpose
Read-only assurance audit for verification failures and their remediation lifecycle. Checks escalation ownership and evidence, failure acknowledgement, remediation assignment, active accountable owners, plans and due dates, overdue actions, and evidence-backed independent closure.

## Inputs
Each register requires `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.

- Failures: `id`, `status`, `severity`, optional `acknowledged`, `escalationOwnerId`, `escalatedAt`, `escalationNoticeRef`.
- Remediations: `id`, `failureId`, `ownerId`, `plan`, `dueAt`, `status`; closed records require `closedAt` and `closureEvidenceRef`, and may carry `independentVerified` and `closerId`.
- People: `id`, `active`.
- Policy rules: `requireRemediationForOpenFailures`, `requireIndependentClosureVerification`, `escalationSeverity`, `requireEscalationNotice`, `requireFailureAcknowledgement`.

## Run
```sh
node scripts/phase240-governance-evidence-failure-remediation-audit.mjs --self-test
node scripts/phase240-governance-evidence-failure-remediation-audit.mjs --failures governance/phase240-failures.json --remediations governance/phase240-remediations.json --people governance/phase240-people.json --policy governance/phase240-policy.json --now 2027-01-01T12:00:00Z --out reports/phase240-audit.json
```

Exit codes: 0 no blockers, 2 blocked audit, 1 input/execution error. Paths are restricted to the repository.

## Assurance boundary
This utility validates supplied registers only. It does not send escalation notices, assign personnel, change failure states, verify external closure evidence, or close remediation actions. Record syntax checks, self-tests, independent review and deployment separately.
