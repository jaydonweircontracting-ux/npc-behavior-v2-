# Phase 300 — Supplier Continuity Exceptions, Risk Acceptance, Expiry and Reassessment Audit

## Purpose
Review supplier continuity exceptions for accountable approval, defined scope and rationale, expiry, reassessment, compensating controls, and closure or revocation evidence. The audit is read-only and does not itself approve risk.

## Input
JSON register containing `suppliers` and `exceptions` arrays. Each exception may include:
- `id`, `supplierId`, `controlOrObjective`, `description`, `businessImpact`, `residualRisk`, `owner`, `openedAt`
- `riskAcceptance`: `approver`, `authority`, `approvedAt`, `rationale`, `scope`
- `expiresAt`, `reassessmentAt`, `reassessmentTriggers`
- `compensatingControls`: objects with `control`, `owner`, `evidenceReference`
- Optional lifecycle fields: `status`, `closedAt`, `closureEvidence`, `revocationReason`

## Checks
1. Stable exception identity and supplier linkage.
2. Exception description, affected control/objective, impact, residual risk, accountable owner, and opening date.
3. Explicit approval by a named person with recorded authority, approval timestamp, rationale, and accepted scope.
4. Mandatory expiry date, expiry state, and warning for exceptions expiring within 30 days.
5. Next reassessment date and documented reassessment triggers.
6. Compensating-control description, owner, and evidence reference.
7. Closure and revocation evidence for records in those lifecycle states.

Expired exceptions and missing approval/expiry essentials are BLOCKED. Incomplete supporting evidence and overdue reassessments are REVIEW. The 30-day warning is a configurable policy convention embedded in this audit, not a legal or contractual deadline.

## Usage
```sh
node scripts/phase300-governance-supplier-continuity-exceptions-risk-acceptance-expiry-reassessment-audit.mjs --self-test
node scripts/phase300-governance-supplier-continuity-exceptions-risk-acceptance-expiry-reassessment-audit.mjs --input ./supplier-exceptions.json
node scripts/phase300-governance-supplier-continuity-exceptions-risk-acceptance-expiry-reassessment-audit.mjs --input ./supplier-exceptions.json --output ./phase300-report.json
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED

## Assurance boundary
The script checks supplied register fields and timestamps only. It does not validate delegated authority, independently assess risk, interpret contracts or regulations, confirm control operation, or grant/extend risk acceptance. A PASS is not an approval or compliance certification.
