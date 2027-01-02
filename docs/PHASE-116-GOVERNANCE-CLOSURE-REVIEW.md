# Phase116 — Independent Governance Evidence Closure Review

## Purpose
Obtain a bounded, two-role independent review of the Phase115 rehearsal evidence audit. The result closes only the evidence-audit review scope; it is not a recovery approval or execution authorization.

## Inputs and checks
- Exact SHA-256 binding to a clean Phase115 report with all five evidence steps verified.
- At least two distinct reviewers with separate governance and risk-review roles, neither of whom participated as the Phase115 rehearsal operator or reviewer.
- Explicit independence and evidence-review attestations.
- A current review window no longer than seven days.
- Scope, residual risks, and source limitations explicitly acknowledged.
- Closure decision exactly `EVIDENCE_AUDIT_COMPLETE_ONLY`.
- All execution, archive mutation, production write, and runtime mutation flags explicitly false.

## Run
```bash
node --check scripts/phase116-governance-closure-review.mjs
node scripts/phase116-governance-closure-review.mjs --self-test
node scripts/phase116-governance-closure-review.mjs --evidenceReport artifacts/phase115/rehearsal-evidence-report.json --review artifacts/phase116/closure-review.json --out artifacts/phase116/closure-review-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_EVIDENCE_CLOSURE_REVIEW_ACCEPTED` or `GOVERNANCE_EVIDENCE_CLOSURE_REVIEW_BLOCKED`. Acceptance means the supplied evidence-review record meets the stated checks. It does not prove external source completeness, archive-provider durability, legal compliance, recoverability, or authorize any restore or execution. Audit-only and read-only.
