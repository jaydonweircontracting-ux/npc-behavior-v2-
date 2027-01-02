# Phase201 — Governance Control Remediation Verification Audit

## Purpose
Verify that governance findings have owned, bounded remediation plans and that closure claims are supported by independent evidence and a successful effectiveness retest.

## Input contract
Schema version 1 requires a fresh read-only register, unique remediation IDs, and zero omitted remediations. Every item identifies its owner, source finding, affected control, actions, start and due dates, status, verification evidence digest, and acceptance threshold.

A closed remediation requires a matching evidence digest, independent verifier distinct from the owner, non-future verification time, and a successful retest meeting the numeric acceptance threshold. Open or in-progress items must not claim verified closure. Approval must not be self-approved. All register/control/production/runtime mutation flags must remain false.

## Run
```bash
node --check scripts/phase201-governance-control-remediation-verification-audit.mjs
node scripts/phase201-governance-control-remediation-verification-audit.mjs --self-test
node scripts/phase201-governance-control-remediation-verification-audit.mjs --register <remediations.json> --observed <verification.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover independent closure, owner self-verification, evidence digest mismatch, failed retest, missing remediation, and mutation.

## Authority boundary
Success is `GOVERNANCE_REMEDIATION_VERIFICATION_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_REMEDIATION_VERIFICATION_BLOCKED`. The audit verifies evidence and does not execute remediation, approve changes, alter controls, or write production/runtime state.
