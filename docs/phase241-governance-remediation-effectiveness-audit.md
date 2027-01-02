# Phase241 — Governance Remediation Effectiveness and Recurrence Audit

## Purpose
Read-only audit of remediation effectiveness after closure. It checks post-closure validation evidence, successful outcomes, validator independence, recurring linked failures, and completion of policy-defined effectiveness observation windows.

## Inputs
All registers require `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.

- Remediations: `id`, `status`, `closedAt`, `ownerId`.
- Validations: `id`, `remediationId`, `checkedAt`, `validatorId`, `result` (PASS/FAIL), `evidenceRef`.
- Failures: optional `remediationId` linking a recurring failure.
- Policy rules: `minimumPostClosureChecks`, `requireDistinctValidator`, `blockOnRecurringFailure`, `requireEffectivenessWindow`, `effectivenessWindowDays`.

## Run
```sh
node scripts/phase241-governance-remediation-effectiveness-audit.mjs --self-test
node scripts/phase241-governance-remediation-effectiveness-audit.mjs --remediations governance/phase241-remediations.json --validations governance/phase241-validations.json --failures governance/phase241-failures.json --policy governance/phase241-policy.json --now 2027-01-01T12:00:00Z --out reports/phase241-audit.json
```

Exit codes: 0 no blockers, 2 blocked audit, 1 input/execution error. Paths are restricted to the repository.

## Assurance boundary
The audit evaluates supplied records only. It does not execute validation tests, close remediation, contact owners, or establish that evidence references are authentic. Record syntax checks, self-tests, independent review, and deployment separately.
