# Phase292 — Governance Supplier Relationship Reviews, Risk Reassessment and Ongoing Oversight Audit

## Purpose
Read-only review of supplier oversight cadence, risk reassessment, decision records, escalation, and follow-through on review actions.

## Input
JSON object with a `reviews` array. Required fields: `id`, `supplier`, `reviewOwner`, `reviewedAt`, `nextReviewAt`, `riskRating`, `reviewOutcome`, and `evidenceReference`. Optional fields: `lastRiskAssessmentAt`, `materialChangeSinceReview`, `reassessmentCompleted`, `escalationReference`, `actions`, and `decisionRecorded`.

Each action may include `owner`, `dueAt`, `status`, and `closureEvidence`.

## Checks
- Required review evidence, ownership, unique IDs, and date validity.
- Review cadence ordering and overdue reviews.
- Escalation traceability for critical supplier risk.
- Staleness of risk assessments and reassessment after material change.
- Action ownership, due dates, overdue status, and closure evidence.
- Recorded decisions for relationship reviews.

## Usage
```sh
node scripts/phase292-governance-supplier-relationship-reviews-risk-reassessment-oversight-audit.mjs --input reviews.json
node scripts/phase292-governance-supplier-relationship-reviews-risk-reassessment-oversight-audit.mjs --input reviews.json --output review-audit.json
node scripts/phase292-governance-supplier-relationship-reviews-risk-reassessment-oversight-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation/input errors.

## Assurance boundary
The audit evaluates supplied review metadata only. It does not determine whether review cadence is contractually or risk-appropriate, validate evidence references, independently confirm risk ratings, or prove that actions were effective.
