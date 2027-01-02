# Phase 344 — Governance Exception, Waiver, Expiry, and Compensating Control Audit

## Purpose
Check whether supplier-continuity exceptions and waivers are scoped, justified, approved by an independent authority, time-limited, periodically reviewed, and supported by effective compensating controls and remediation.

## Input
JSON object containing an `exceptions` array. Records may include:
- Identity/scope: `exceptionId`, `supplierId`, `controlReference`, `exceptionType` (exception/waiver/deviation), `scope`, `businessRationale`, `riskOwner`, `residualRiskRating`.
- Request/decision: `requestedAt`, `requester`, `status`, `approver`, `approvalReference`, `approvedAt`, `rejectionReference`, `revocationReference`.
- Lifecycle: `expiresAt`, `reviewOwner`, `nextReviewAt`.
- Controls: `compensatingControls` with `controlId`, `owner`, `frequency`, `evidenceRef`, `status`.
- Remediation: `remediationRequired`, `remediationOwner`, `remediationTargetDate`, `remediationStatus`, `remediationEvidenceRef`.

## Checks
1. Unique exception identity, supplier/control scope, type, rationale, risk ownership, and residual-risk rating.
2. Request date and valid lifecycle status.
3. Approval authority independent of requester, approval reference, and decision date.
4. Mandatory expiry, valid date ordering, review owner, and future review date.
5. Compensating control ownership, frequency, evidence reference, and failed/overdue states.
6. Required remediation ownership, target date, overdue status, and completion evidence.
7. Rejection/revocation evidence and consistency of expired status.

## Status
- `PASS`: no issues detected in the supplied register.
- `REVIEW`: incomplete request, review, control, or remediation metadata requires attention.
- `BLOCKED`: invalid approval authority, expired approved waiver, missing compensating controls, failed/overdue compensating controls, or unsupported remediation completion is detected.

## Limitations
This is a read-only register consistency audit. It does not determine whether an exception is legally or operationally permissible, validate approval signatures, test compensating controls, or establish that control evidence is authentic. The organization must define permitted exception classes, risk tolerances, approval delegations, and control effectiveness criteria.

## Usage

```bash
node scripts/phase344-governance-supplier-continuity-evidence-assurance-governance-exception-waiver-register-expiry-compensating-control-audit.mjs --input register.json
node scripts/phase344-governance-supplier-continuity-evidence-assurance-governance-exception-waiver-register-expiry-compensating-control-audit.mjs --input register.json --output phase344-report.json
node scripts/phase344-governance-supplier-continuity-evidence-assurance-governance-exception-waiver-register-expiry-compensating-control-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED, `2` for invocation errors. The exported `evaluate(input, nowValue)` supports deterministic evaluation.
