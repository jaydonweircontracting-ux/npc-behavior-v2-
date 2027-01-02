# Phase 364 — Supplier Remediation Effectiveness and Independent Retesting

## Purpose
Check whether supplier corrective actions are supported by effectiveness tests, whether retesting is independent, and whether failed or partial tests lead to a retest plan. Also track recurrence analysis and closure approval. The audit reads register metadata only.

## Input
- \`remediationActions[]\`: \`id\`, \`status\`, \`closureApprovedBy\`, \`repeatFinding\`, \`rootCauseAnalysisReference\`.
- \`effectivenessTests[]\`: \`id\`, \`actionId\`, \`tester\`, \`independent\`, \`testerIsActionOwner\`, \`testedAt\`, \`method\`, \`evidenceReference\`, \`result\` (pass/fail/partial), \`approver\`, \`retestPlan\`, optional positive integer \`sampleSize\`.
- \`recurrenceEvents[]\`: \`eventId\`, \`relatedActionId\`, \`occurredAt\`, \`analysisReference\`, \`owner\`.

Dates should be ISO-8601 strings.

## Checks
1. Test IDs are present and unique; test-to-action references resolve.
2. Tester, test date, method, and evidence reference are recorded.
3. Independent testing is explicitly declared; action-owner conflicts block.
4. Results use pass/fail/partial. Passing tests identify an approver; failed or partial tests include a retest plan.
5. Closed actions require at least one passing effectiveness test and a closure approver.
6. Repeat findings include root-cause analysis references.
7. Recurrence events link to actions and include date, analysis reference, and owner.

## Usage
\`\`\`sh
node scripts/phase364-governance-supplier-continuity-evidence-assurance-supplier-remediation-effectiveness-and-independent-retesting-audit.mjs --self-test
node scripts/phase364-governance-supplier-continuity-evidence-assurance-supplier-remediation-effectiveness-and-independent-retesting-audit.mjs --input supplier-remediation-register.json --output remediation-effectiveness-audit.json
\`\`\`

## Status and exit codes
- \`PASS\`: no metadata issues.
- \`REVIEW\`: gaps require human review.
- \`BLOCKED\`: blockers include invalid test identity/linkage, tester conflict, missing recurrence identity, or closure without a passing retest.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED.

## Limitations
The audit does not perform tests, inspect referenced evidence, verify sample representativeness, authenticate tester qualifications, or prove that a control remains effective over time. It cannot establish causation from recurrence data. A PASS is not independent assurance; it only indicates that the supplied register metadata passed these checks.
