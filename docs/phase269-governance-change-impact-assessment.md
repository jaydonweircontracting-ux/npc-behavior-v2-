# Phase269 — Governance Change-Impact Assessment Quality Audit

## Purpose
Read-only validation that approved changes have a complete, independent impact assessment before approval, including affected components, risk dimensions, mitigations, and test scope.

## Input
UTF-8 JSON containing:
- `changeRequests`: records with unique `id`, `requestedBy`, `approvedBy`, `status`, and `approvedAt`.
- `impactAssessments`: records with unique `id`, `changeRequestId`, `assessor`, `completedAt`, non-empty `affectedComponents`, `operationalRisk`, `securityRisk`, `dataRisk`, `dependencies`, `mitigationPlan`, and `testScope`.

Risk levels are `low`, `moderate`/`medium`, `high`, or `critical`. An approved request must have exactly one assessment. The assessor must differ from the request's requester and approver, and the assessment must be completed no later than approval.

## Run
```sh
node scripts/phase269-governance-change-impact-assessment.mjs --self-test
node scripts/phase269-governance-change-impact-assessment.mjs --input docs/fixtures/change-impact-register.json
```

The report is written to stdout. The input path is restricted to the repository root.

## Checks
- required arrays and unique request/assessment identifiers;
- assessment-to-request referential integrity;
- independent assessor separation;
- assessment completion before approval;
- affected-component presence and duplicate detection;
- valid operational, security, and data risk levels;
- dependency-list, mitigation-plan, and test-scope presence;
- exactly one assessment for each approved change.

## Status and exit codes
`PASS` means no blocker-level issue; warnings may remain. `BLOCKED` means at least one blocker. Exit code `0` is PASS, `2` is BLOCKED, and other non-zero codes indicate usage or input errors.

## Assurance boundary
This audit checks declared assessment records and their timing/relationships. It does not independently determine risk, verify the quality of a mitigation or test plan, authenticate assessors, or prove that assessment preceded an actual operational approval. Authorization linkage is checked separately by Phase268. No network, deployment, or source-register mutation occurs.
