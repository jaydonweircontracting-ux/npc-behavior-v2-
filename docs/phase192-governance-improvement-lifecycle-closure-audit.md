# Phase192 — Governance Improvement Lifecycle Closure Audit

## Purpose
Provide a final, evidence-bound, read-only closure gate for the governance-improvement lifecycle. Reconcile sustained monitoring to explicit closure records, confirm acceptance evidence and independent review, preserve reusable lessons, and keep exceptions and regressions visible. Closure is not permission to execute or mutate production state.

## Inputs and checks
Requires a Phase191 report with status `GOVERNANCE_IMPROVEMENT_SUSTAINABILITY_VERIFIED_READ_ONLY` and no findings. The closure register must bind the exact SHA-256 of that report, be recently reviewed, and attest to read-only operation.

The `closureItems` manifest must reconcile one-to-one with Phase191's `monitoringItemsChecked` count and contain unique action IDs. Every item must be explicitly CLOSED, meet its acceptance criteria, include hash-bound acceptance and final-state evidence, report zero open exceptions and unresolved regressions, and state that rollback is not required.

Each closure item must retain distinct owner, closure approver, and independent reviewer identities, with hash-bound review evidence. Each linked lesson must have a stable ID, hash-bound lesson record, and RETAINED disposition. The register must disclose zero open exceptions, unresolved regressions, unassigned follow-ups, open risk IDs, and suppressed items.

## Run
```sh
node --check scripts/phase192-governance-improvement-lifecycle-closure-audit.mjs
node scripts/phase192-governance-improvement-lifecycle-closure-audit.mjs --self-test
node scripts/phase192-governance-improvement-lifecycle-closure-audit.mjs --phase191Report <phase191-report.json> --closureRegister <closure-register.json> --out <report.json>
```

All input and output paths must remain inside the repository. The audit recomputes the Phase191 report SHA-256 and compares it with the register binding.

## Authority boundary
Successful output is `GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_VERIFIED_READ_ONLY`; otherwise it is `GOVERNANCE_IMPROVEMENT_LIFECYCLE_CLOSURE_BLOCKED`. This audit performs no execution, production write, runtime mutation, record mutation, control change, or notification. A successful report records evidence of closure; it does not authorize future changes.
