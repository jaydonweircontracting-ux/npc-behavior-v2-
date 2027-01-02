# Phase217 — Governance Control Remediation and Closure Verification Audit

## Purpose
Verify every governance finding has a traceable corrective and preventive remediation plan, accountable ownership, independently verified effectiveness, regression evidence, an authorized residual-risk disposition, and closure only after verification.

## Inputs
- Findings register: schema version 1, unique finding IDs, control reference, severity, description, accountable owner, opened timestamp, lifecycle status, and numeric zero missing count.
- Remediation plans: schema version 1, unique plan IDs, finding reference, remediation owner, root cause, corrective and preventive actions, due timestamp, SHA-256 plan digest, and numeric zero missing count.
- Verification register: schema version 1, unique verification IDs, finding reference, independent verifier, pass/fail result, test evidence and SHA-256 digest, verification/closure timestamps, regression-test result/evidence, residual-risk disposition and authority where applicable, and numeric zero missing count.

## Run
```bash
node --check scripts/phase217-governance-control-remediation-closure-audit.mjs
node scripts/phase217-governance-control-remediation-closure-audit.mjs --self-test
node scripts/phase217-governance-control-remediation-closure-audit.mjs --findings <findings.json> --plans <plans.json> --verification <verification.json> --out <report.json>
```

All input and output paths must remain inside the repository. Self-tests cover valid closure, missing plan, malformed plan digest, owner self-verification, failed effectiveness proof, missing regression coverage, and closure without independent verification.

## Authority boundary
This audit is read-only. It does not implement remediation, alter findings, approve residual risk, close controls, or modify production/runtime state. Success is `GOVERNANCE_CONTROL_REMEDIATION_CLOSURE_VERIFIED_READ_ONLY`; failures are blocked.
