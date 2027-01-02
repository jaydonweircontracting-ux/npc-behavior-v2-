# Phase 170 — Corrective-Action Governance Closure and Sustained-Control Readiness Audit

## Purpose
Assess whether corrective-action governance controls are ready for formal closure review and sustained operation. This is evidence verification only; it does not close actions, accept risk, authorize recovery, or change controls.

## Required gates
1. Exact SHA-256 binding to a clean Phase169 evidence-continuity report.
2. Complete, hash-bound control register with unique control IDs, owners and evidence.
3. Every sustained control is active, attested, recently tested, effective, and has a future next-test date.
4. No unresolved high or critical exceptions; any remaining low/medium exception is tracked, owned and evidenced.
5. Scoped closure-readiness decision with hash-bound decision evidence.
6. At least two distinct, independent, recent reviewers.
7. Explicit read-only attestations: no closure, action closure, control change, register mutation, notification, recovery authorization, production write or runtime mutation.

## Run
```bash
node --check scripts/phase170-corrective-action-closure-readiness-audit.mjs
node scripts/phase170-corrective-action-closure-readiness-audit.mjs --self-test
node scripts/phase170-corrective-action-closure-readiness-audit.mjs --continuityReport <phase169-report.json> --closurePackage <closure-package.json> --controlRegister <control-register.json> --out <report.json>
```

## Results
Pass: `GOVERNANCE_CORRECTIVE_ACTION_CLOSURE_READINESS_VERIFIED_READ_ONLY`.
Block: `GOVERNANCE_CORRECTIVE_ACTION_CLOSURE_READINESS_BLOCKED`.

Negative tests cover an incorrect upstream hash, stale control test, unresolved critical exception and attempted closure mutation.
