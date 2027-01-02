# Phase193 — Governance Institutional Learning Continuity Audit

## Purpose
Verify that lessons from every closed governance improvement remain traceable, safe to retain, actionable, and assigned for continued maintenance. This is a read-only continuity check, not a workflow executor.

## Inputs and checks
Requires a Phase192 report with status `GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_VERIFIED_READ_ONLY` and no findings. The learning register binds the exact Phase192 report SHA-256, is recently reviewed, and attests to read-only operation.

The `lessons` manifest must reconcile to Phase192's `closureItemsChecked` count and use unique lesson IDs. Each lesson must link to its action, hash-bound lesson record, and hash-bound origin evidence; its disposition must be RETAINED. Every lesson must state a reusable learning statement, trigger condition, preventive practice, validation method, maintenance owner, and review cadence.

Records must be marked sanitized and explicitly contain neither credentials nor personal identifiers. Dropped, unowned, unresolved, or omitted lessons block the audit. The register must also attest that no records, actions, production/runtime state, or notifications were mutated.

## Run
```sh
node --check scripts/phase193-governance-institutional-learning-continuity-audit.mjs
node scripts/phase193-governance-institutional-learning-continuity-audit.mjs --self-test
node scripts/phase193-governance-institutional-learning-continuity-audit.mjs --phase192Report <phase192-report.json> --learningRegister <learning-register.json> --out <report.json>
```

All paths must remain inside the repository. The audit recomputes the Phase192 report SHA-256 and compares it with the register binding.

## Authority boundary
Successful output is `GOVERNANCE_INSTITUTIONAL_LEARNING_CONTINUITY_VERIFIED_READ_ONLY`; otherwise it is `GOVERNANCE_INSTITUTIONAL_LEARNING_CONTINUITY_BLOCKED`. The audit performs no record mutation, action execution, production write, runtime mutation, or notification.
