# Phase 297 — Supplier Incident-Response Exercise and Corrective-Action Effectiveness Audit

## Purpose
Assess the completeness of supplier incident-response exercise records and whether identified corrective actions have traceable ownership, remediation, closure evidence, and effectiveness verification. This is a read-only evidence audit, not a certification or substitute for a risk-based exercise program.

## Inputs
JSON register with `suppliers`, `exercises`, and `correctiveActions` arrays.

Exercise records support:
- Stable `id` and registered `supplierId`
- `scenario`, `scope`, `objectives`, `participants`, `facilitator`, `heldAt`
- `outcome`, `observations`, evidence references (`uri` or `reference`)
- `measures` with `name`, `target`, and `actual`

Corrective-action records support:
- `id`, `supplierId`, `sourceExerciseId`, `finding`, `rootCause`
- `owner`, `dueAt`, `remediationPlan`, `status`
- For closed actions: `closedAt`, `closureEvidence`
- For verified actions: `verificationMethod`, `verifiedBy`, `verifiedAt`, `effectiveness` (`effective` or `ineffective`)
- Ineffective actions should identify a reopened/replacement action using `reopenedAs`.

## Checks
1. Supplier linkage and stable/unique exercise and action identifiers.
2. Exercise scenario, scope, objectives, participants, facilitator, date, outcome, observations, and evidence.
3. Measurable exercise objectives with target and observed results.
4. Corrective-action source linkage, finding, root cause, owner, due date, and remediation plan.
5. Closure timestamp and evidence for actions marked closed.
6. Effectiveness verification method, verifier, timestamp, and explicit result for actions marked verified.
7. Follow-up linkage when an action is assessed ineffective.

## Usage
```sh
node scripts/phase297-governance-supplier-incident-response-exercise-corrective-action-effectiveness-audit.mjs --self-test
node scripts/phase297-governance-supplier-incident-response-exercise-corrective-action-effectiveness-audit.mjs --input ./supplier-exercise-register.json
node scripts/phase297-governance-supplier-incident-response-exercise-corrective-action-effectiveness-audit.mjs --input ./supplier-exercise-register.json --output ./phase297-report.json
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED

## Assurance boundary
The script validates only the supplied local structure and evidence references. It does not authenticate evidence, execute exercises, contact suppliers, assess technical recovery, establish whether exercise frequency is adequate, or prove remediation effectiveness. A recorded verification is an evidence assertion and must be independently substantiated by the responsible assurance function.
