# Phase 168 — Corrective-Action Effectiveness and Recurrence Prevention Audit

## Purpose
Verify that closed corrective actions demonstrably work after implementation, remain effective through a meaningful observation window, and have no unresolved recurrence or regression. Evidence-only; no action execution or register mutation.

## Required gates
1. Exact hash binding to a clean Phase167 priority report and the action register.
2. Unique action and exception identifiers.
3. Every closed action has one recent, independent, evidence-bound effectiveness test with expected and observed outcomes.
4. A complete observation window of at least 30 days with hash-bound monitoring evidence.
5. Recurrence or regression cannot be reported as effective.
6. Open, failed, or recurring actions remain open and have an owner, future review, and escalation evidence.
7. Two independent reviewers and explicit no-mutation/no-execution attestations.

## Run
```bash
node --check scripts/phase168-corrective-action-effectiveness-audit.mjs
node scripts/phase168-corrective-action-effectiveness-audit.mjs --self-test
node scripts/phase168-corrective-action-effectiveness-audit.mjs --priorityReport <phase167-report.json> --actionRegister <action-register.json> --effectivenessEvidence <effectiveness-evidence.json> --out <report.json>
```

## Results
Pass: `GOVERNANCE_CORRECTIVE_ACTION_EFFECTIVENESS_VERIFIED_READ_ONLY`.
Block: `GOVERNANCE_CORRECTIVE_ACTION_EFFECTIVENESS_BLOCKED`.

Self-tests cover a valid evidence package, wrong upstream hash, missing effectiveness test, detected recurrence, and mutation attempt.
