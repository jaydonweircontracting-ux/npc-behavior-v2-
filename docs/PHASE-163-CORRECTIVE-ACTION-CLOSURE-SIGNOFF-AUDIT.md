# Phase 163 — Corrective-Action Closure and Governance Sign-Off Audit

## Purpose
Verify that every corrective action recorded in the Phase162 recovery-exercise evidence is closed with chronological remediation and independent retest evidence, and that two independent approvers have issued a current, explicitly scoped closure sign-off. This is an evidence audit only; it does not close actions or execute a sign-off.

## Required gates
1. Exact SHA-256 binding to a clean Phase162 recovery-exercise evidence report.
2. Every corrective action is uniquely identified, CLOSED, and supported by remediation evidence, a successful independent retest, and closure approval evidence.
3. Remediation, retest, and closure timestamps are valid and chronological.
4. Sign-off explicitly covers all Phase162 corrective actions, approves closure, and is supported by a current evidence reference and hash.
5. At least two distinct, independent, attested approvers; neither may be an action owner or retest verifier.
6. No action closure, remediation, sign-off execution, notification, record/evidence mutation, production write, or runtime mutation.

## Run
```bash
node --check scripts/phase163-corrective-action-closure-signoff-audit.mjs
node scripts/phase163-corrective-action-closure-signoff-audit.mjs --self-test
node scripts/phase163-corrective-action-closure-signoff-audit.mjs --exerciseEvidenceReport artifacts/phase162/recovery-exercise-evidence-report.json --closureRecord artifacts/phase163/corrective-action-closure-record.json --out artifacts/phase163/corrective-action-closure-signoff-report.json
```

## Result
A clean audit returns `GOVERNANCE_CORRECTIVE_ACTION_CLOSURE_SIGNOFF_VERIFIED_READ_ONLY`. Any failed gate returns `GOVERNANCE_CORRECTIVE_ACTION_CLOSURE_SIGNOFF_BLOCKED` with a non-zero exit code.

## Negative tests
The self-test verifies blocking for an incorrect Phase162 report hash, an open action, invalid chronology, stale sign-off, an action actor presented as an approver, and executed sign-off.
