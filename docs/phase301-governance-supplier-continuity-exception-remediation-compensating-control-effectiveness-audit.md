# Phase 301 — Supplier Continuity Exception Remediation and Compensating-Control Effectiveness Audit

## Purpose
Review the linkage from supplier continuity exceptions to corrective actions, closure evidence, compensating-control tests, and documented resolution. The audit is read-only and does not itself verify control operation or authorize closure.

## Input
JSON register with:
- `exceptions`: `id`, `status`, and, when resolved, `resolvedAt` and `resolutionEvidence`.
- `remediationActions`: `id`, `exceptionId`, `finding`, `rootCause`, `owner`, `dueAt`, `plan`, `status`; optional `closedAt`, `closureEvidence`, `effectiveness`, `escalationReference`.
- `controlTests`: `id`, `exceptionId`, `controlReference`, `testMethod`, `testedAt`, `testedBy`, `result`, `evidence`; optional `followUpActionId`.

## Checks
1. Stable and unique remediation-action and control-test identifiers.
2. Valid exception linkage for actions and tests.
3. Finding, root cause, owner, due date, remediation plan, and status.
4. Escalation evidence for actions explicitly marked overdue.
5. Closure date, closure evidence, and effectiveness disposition.
6. Compensating-control test method, date, tester, result, and traceable evidence.
7. Follow-up linkage for ineffective controls.
8. Resolved exceptions have resolution date/evidence and an effective linked control-test result.

## Usage
```sh
node scripts/phase301-governance-supplier-continuity-exception-remediation-compensating-control-effectiveness-audit.mjs --self-test
node scripts/phase301-governance-supplier-continuity-exception-remediation-compensating-control-effectiveness-audit.mjs --input ./supplier-exception-remediation.json
node scripts/phase301-governance-supplier-continuity-exception-remediation-compensating-control-effectiveness-audit.mjs --input ./supplier-exception-remediation.json --output ./phase301-report.json
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED

## Assurance boundary
The script evaluates only supplied records and links. It does not inspect control configuration, reproduce recovery tests, authenticate evidence, determine whether remediation is sufficient, or independently approve risk closure. A PASS is not a certification of operational effectiveness.
