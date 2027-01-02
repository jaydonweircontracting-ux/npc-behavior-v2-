# Phase286 — Governance Third-Party Continuity, Supplier Exit Readiness and Substitution Assurance Audit

## Purpose
Read-only review of supplier continuity and exit-readiness records, including contractual recovery commitments, data portability, alternatives, and supplier-failure contingencies.

## Input
JSON object containing a `suppliers` array. Required fields per supplier: `id`, `name`, `owner`, `criticality` (`critical|high|medium|low`), `continuityPlan`, `contractualRecoveryCommitment`, `exitPlan`, `dataPortability`, `alternativeProvider`, and `lastReviewedAt`. Optional fields: `continuityTested`, `exitTestRequired`, `exitTestDate`, `failureScenario`, `failureContingency`, and `contractExpiry`.

## Checks
- Required metadata, unique IDs, and criticality vocabulary.
- Continuity-plan existence and testing for critical suppliers.
- Contractual recovery commitment completeness.
- Exit-plan existence and data-portability evidence.
- Alternative-provider identification for critical suppliers.
- Required exit-test scheduling.
- Failure-scenario contingency and valid review/contract dates.

## Usage
```sh
node scripts/phase286-governance-third-party-continuity-supplier-exit-readiness-audit.mjs --input supplier-register.json
node scripts/phase286-governance-third-party-continuity-supplier-exit-readiness-audit.mjs --input supplier-register.json --output supplier-audit.json
node scripts/phase286-governance-third-party-continuity-supplier-exit-readiness-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means one or more blockers. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation/input errors.

## Assurance boundary
This validates supplied register fields only. It does not inspect contracts, verify supplier claims, test continuity, confirm portability, or prove an alternative provider can accept production workloads. Evidence owners must independently validate source documents and test results.
