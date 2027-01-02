# Phase165 — Recovery Exception Remediation and Closure Evidence Audit

## Purpose
Audit corrective-action ownership, coverage, due dates, independent verification, and closure evidence for recovery exceptions. The audit evaluates evidence only; it never executes remediation or changes exception/action records.

## Inputs
- Clean, hash-bound Phase164 recovery exception escalation report.
- Phase164 exception register.
- Corrective-action register with unique action IDs, linked exception IDs, accountable action owners, descriptions, measurable success criteria, evidence references and SHA-256 digests, due dates, and lifecycle states.
- Closure evidence with independent verifier, verification method, success-criteria result, evidence digest and timestamp.
- Independent review attestations and explicit non-mutation declarations.

## Required controls
1. Verify the exact Phase164 report hash and require a clean escalation-audit status.
2. Require unique action IDs, valid exception references, accountable action owners distinct from exception owners, measurable success criteria, evidence hashes, due dates and recognized states.
3. Require every open HIGH or CRITICAL exception to have at least one tracked corrective action.
4. Require every action marked CLOSED to have exactly one independent, evidence-bound verification that confirms its success criteria.
5. Do not permit action closure while its linked exception remains open or lacks independently verified exception-closure evidence.
6. Require overdue open actions to carry a hash-bound escalation receipt to someone other than the action owner.
7. Require at least two distinct independent reviewers and a review completed within 30 days.
8. Require explicit non-mutation: no remediation execution, action/exception record changes, archive mutation, notifications, production writes or runtime execution.
9. Any missing, unsupported, overdue-without-escalation, unverified or conflicting evidence blocks the verified status.

## CLI
```bash
node scripts/phase165-recovery-exception-remediation-closure-audit.mjs \
  --priorReport artifacts/phase164/recovery-exception-escalation-report.json \
  --exceptionRegister artifacts/phase164/recovery-exception-register.json \
  --actionRegister artifacts/phase165/recovery-corrective-action-register.json \
  --closureEvidence artifacts/phase165/recovery-action-closure-evidence.json \
  --out artifacts/phase165/recovery-exception-closure-report.json

node scripts/phase165-recovery-exception-remediation-closure-audit.mjs --self-test
```

## Self-test negative coverage
A valid fixture is paired with negative cases for missing closure evidence, owner self-verification, an untracked high-severity exception, incorrect Phase164 report hash and action-record mutation.

## Output and authority boundary
A verified result is GOVERNANCE_RECOVERY_EXCEPTION_REMEDIATION_CLOSURE_VERIFIED_READ_ONLY. Any failed control yields GOVERNANCE_RECOVERY_EXCEPTION_REMEDIATION_CLOSURE_BLOCKED. The report does not close exceptions, approve risk, execute remediation, initiate failover or authorize production recovery.

## Scope
Scripts and documentation only. No gameplay/runtime files, production configuration, archive contents or operational exception/action records are modified.
