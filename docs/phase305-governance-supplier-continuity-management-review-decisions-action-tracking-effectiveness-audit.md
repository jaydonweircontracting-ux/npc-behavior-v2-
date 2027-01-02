# Phase305 — Supplier Continuity Management Review Decisions, Action Tracking and Effectiveness Audit

## Purpose
Inspect management-review records, assigned follow-up actions, overdue work, risk acceptance, and evidence that corrective actions achieved their intended outcomes. This is a local read-only evidence audit, not a legal or certification opinion.

## Input register
UTF-8 JSON with optional arrays:
- `reviews`: `id`, `heldAt`, `scope`, `attendees`, `chair`, `inputsConsidered`, `decisions`, `minutesRef`, `followUpRequired`, `followUpActionIds`.
- `actions`: `id`, `reviewId`, `description`, `owner`, `dueAt`, `priority`, `status`, `completionEvidence`, `riskAcceptanceOwner`, `riskAcceptanceRationale`, `riskAcceptanceExpiry`, `effectivenessRequired`, `effectivenessEvidenceIds`.
- `effectivenessEvidence`: `id`, `actionId`, `testedAt`, `method`, `expectedOutcome`, `observedOutcome`, `result`, `retestOrEscalation`, `evidenceRef`, `reviewer`.

Dates should be parseable ISO-8601 values. Action status values are supplied as recorded; recognized terminal values for overdue evaluation are `complete`, `cancelled`, and `accepted-risk`. Effectiveness result must be `effective`, `ineffective`, or `inconclusive`.

## Audit coverage
- Review identity, timing, scope, attendance, chair, inputs considered, documented decisions, minutes, and follow-up linkage.
- Action identity, review linkage, description, owner, due date, priority, status, overdue state, completion evidence, and time-bounded risk acceptance.
- Effectiveness test identity, action linkage, date, method, acceptance criteria, observed outcome, result, follow-up for weak results, evidence reference, and reviewer.

## Run
```sh
node scripts/phase305-governance-supplier-continuity-management-review-decisions-action-tracking-effectiveness-audit.mjs --input register.json
node scripts/phase305-governance-supplier-continuity-management-review-decisions-action-tracking-effectiveness-audit.mjs --input register.json --output report.json
node scripts/phase305-governance-supplier-continuity-management-review-decisions-action-tracking-effectiveness-audit.mjs --self-test
```

## Output and exit codes
JSON output includes `schemaVersion`, `readOnly`, `mutated`, `status`, `issues`, and counts. `BLOCKED` indicates one or more high-severity gaps; `REVIEW` indicates medium/low gaps without high-severity gaps; `PASS` indicates no findings. Exit codes: 0 PASS, 1 REVIEW/BLOCKED, 2 invalid invocation.

## Assurance boundary
The tool checks only the supplied snapshot. It does not independently authenticate minutes or evidence, contact action owners, determine whether risk acceptance is appropriate, or change source data. Reviewers must validate context, materiality, and remediation decisions.
