# Phase261 — Governance Corrective-Action Closure and Effectiveness Audit

## Purpose
Read-only validation of corrective-action ownership, root-cause linkage, closure records, effectiveness assessments, and supporting evidence references.

## Input register
UTF-8 JSON with:
- `correctiveActions`: records with `id`, `owner`, `rootCause`, `dueAt`, `status`, optional `closedAt`, `effectivenessAssessment`, and `evidenceIds`.
- `evidence`: records with `id`, `actionId`, `source`, and `digest`.

Closed statuses are `closed`, `complete`, and `completed`. Every closed action requires a closure timestamp, effectiveness assessment, and at least one evidence reference. Evidence must point to a known action. Evidence identifiers referenced by actions must resolve.

## Run
```sh
node scripts/phase261-governance-corrective-action-effectiveness-audit.mjs --self-test
node scripts/phase261-governance-corrective-action-effectiveness-audit.mjs --input docs/fixtures/corrective-action-register.json
node scripts/phase261-governance-corrective-action-effectiveness-audit.mjs --input docs/fixtures/corrective-action-register.json --output docs/fixtures/corrective-action-report.json
```

The optional output path is confined to the repository root. Without it, the report is emitted to stdout.

## Checks
- required arrays and unique action/evidence identifiers;
- action owner, root cause, and due-date completeness;
- recognized action states;
- closure timestamp and effectiveness assessment for closed actions;
- evidence existence, provenance fields, and action linkage;
- dangling references in both directions.

## Status
`PASS` means no blocker-level issues; warnings may remain. `BLOCKED` means at least one blocker-level issue. Exit code is `0` for PASS and `2` for BLOCKED. Input, usage, or JSON errors exit non-zero.

## Assurance boundary
The audit checks recorded fields and references only. It does not independently validate the truth of an effectiveness claim, authenticate evidence, determine whether a root cause is correct, or alter source records. It performs no network or deployment operations.
