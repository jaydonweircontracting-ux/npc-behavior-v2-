# Phase164 — Recovery Exception Escalation and Risk Acceptance Audit

## Purpose
Verify that unresolved recovery exceptions are classified, evidence-bound, escalated at the required severity, and—where risk is accepted—approved by an independent authority within a defined scope and expiry. The audit records deficiencies; it does not remediate exceptions or execute recovery.

## Inputs
- Clean, hash-bound Phase163 recovery readiness report.
- Exception register with unique IDs, severity, accountable owner, description, source evidence and SHA-256, lifecycle status, opening time and due date.
- Escalation evidence with recipient, channel, timestamp and hash-bound receipt.
- Risk acceptance records with independent accepting authority, rationale, scope, residual risk, evidence digest, acceptance time and expiry.
- Closure evidence for exceptions marked closed.
- Independent reviewers and explicit read-only declarations.

## Required controls
1. Verify the Phase163 report's exact SHA-256 and clean no-drift status.
2. Require a non-empty exception register with unique IDs, recognized severity, accountable owners, valid evidence digests and coherent lifecycle dates.
3. Require exactly one timely escalation receipt for every HIGH or CRITICAL exception. The recipient must differ from the exception owner.
4. Require every ACCEPTED exception to have exactly one independently authorized risk acceptance. Approval must be scoped to the exception, state rationale and residual risk, include evidence, and remain unexpired.
5. Reject owner self-approval, expired approvals, missing evidence, missing scope, and unsupported risk acceptance.
6. Require independently verified closure evidence for every CLOSED exception.
7. Require at least two distinct independent reviewers and a review completed within 30 days.
8. Require explicit non-mutation: no remediation, production recovery, record/archive changes, notifications, production writes or runtime execution.
9. Any missing, late, stale, invalid, conflicting or unsupported evidence blocks the verified status.

## CLI
```bash
node scripts/phase164-recovery-exception-escalation-audit.mjs \
  --priorReport artifacts/phase163/recovery-readiness-drift-report.json \
  --exceptionRegister artifacts/phase164/recovery-exception-register.json \
  --escalationEvidence artifacts/phase164/recovery-exception-escalation-evidence.json \
  --out artifacts/phase164/recovery-exception-escalation-report.json

node scripts/phase164-recovery-exception-escalation-audit.mjs --self-test
```

## Self-test negative coverage
A valid fixture is paired with negative cases for missing escalation receipt, owner self-approval, expired risk acceptance, incorrect Phase163 hash and remediation mutation.

## Output and authority boundary
A verified result is GOVERNANCE_RECOVERY_EXCEPTION_ESCALATION_VERIFIED_READ_ONLY. Any failed control yields GOVERNANCE_RECOVERY_EXCEPTION_ESCALATION_BLOCKED. This report grants no authority to accept risk, close exceptions, apply remediation, change production, initiate failover or execute recovery.

## Scope
Scripts and documentation only. No gameplay/runtime files, production configuration, archive contents or operational exception records are modified by this phase.
