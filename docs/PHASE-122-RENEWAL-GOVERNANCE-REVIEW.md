# Phase122 — Renewal Recommendation Governance Review

## Purpose
Require an independent governance and risk review of the Phase121 audited recommendation. Reviewers must be distinct from the Phase121 recommendation approvers. This creates a review record only; it does not grant renewal or retention-policy authority.

## Inputs
- A clean Phase121 report with exact SHA-256 binding.
- Matching handoff, policy, renewal-state, and recommendation identities.
- Distinct GOVERNANCE_REVIEWER and RISK_REVIEWER attestations, neither overlapping Phase121 approvers.
- Explicit recommendation-review-only scope and a residual-risk statement.
- Explicit false values for renewal authorization/execution, policy changes, archive mutation, deletion, production writes, runtime mutation, and execution.

## Run
```bash
node --check scripts/phase122-renewal-governance-review.mjs
node scripts/phase122-renewal-governance-review.mjs --self-test
node scripts/phase122-renewal-governance-review.mjs --decisionReport artifacts/phase121/renewal-decision-report.json --review artifacts/phase122/governance-review.json --out artifacts/phase122/governance-review-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RENEWAL_RECOMMENDATION_REVIEWED` or `GOVERNANCE_RENEWAL_RECOMMENDATION_REVIEW_BLOCKED`. The result is governance-review evidence only. Separate human authorization and operational controls remain outside these scripts. No renewal, policy change, archive write, deletion, deployment, or runtime action is performed or enabled.
