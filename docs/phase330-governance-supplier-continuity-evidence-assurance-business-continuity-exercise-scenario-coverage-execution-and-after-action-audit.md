# Phase 330 — Supplier Continuity Evidence Assurance: Business Continuity Exercise Scenario Coverage, Execution, and After-Action Audit

## Purpose
Review continuity exercise coverage, scenario ownership and dependencies, exercise execution evidence, results, debriefs, and after-action remediation.

## Input contract
- `scenarios[]`: `id`, `title`, `continuityObjective`, `supplierOrService`, `riskScenario`, `expectedRecoveryTarget`, `owner`, `lastReviewedOn`, `dependencies[]`.
- `exercises[]`: `id`, `scenarioId`, `plannedDate`, `actualDate`, `facilitator`, `participantsRef`, `objectivesRef`, `executionEvidenceRef`, `result` (successful | partial | failed | cancelled), `debriefDate`; partial/failed exercises require `immediateContainmentRef`.
- `afterActionFindings[]`: `id`, `exerciseId`, `observation`, `impact`, `rootCause`, `recommendation`, `owner`, `dueDate`, `status` (open | in_progress | completed | accepted). Completed findings require `completionEvidenceRef`, `validatedBy`, `validatedOn`. Accepted findings require `acceptanceAuthority`, `acceptanceRationale`, `acceptedOn`, `reviewBy`.

Dates should be ISO-8601. All references are validated only within the supplied register.

## Checks
1. Stable scenario and exercise IDs and required scenario metadata.
2. Scenario dependencies and continuity objectives are recorded.
3. Exercises link to known scenarios and include planning, execution, participation, objectives, evidence, results, and debrief records.
4. Partial or failed exercises include a containment/recovery reference.
5. Every scenario has an exercise record.
6. After-action findings trace to exercises and have owners, due dates, and valid statuses.
7. Completed findings have validation evidence; accepted findings have authority, rationale, and review dates.

## Usage
```sh
node scripts/phase330-governance-supplier-continuity-evidence-assurance-business-continuity-exercise-scenario-coverage-execution-and-after-action-audit.mjs --input exercise-register.json
node scripts/phase330-governance-supplier-continuity-evidence-assurance-business-continuity-exercise-scenario-coverage-execution-and-after-action-audit.mjs --input exercise-register.json --output phase330-report.json
node scripts/phase330-governance-supplier-continuity-evidence-assurance-business-continuity-exercise-scenario-coverage-execution-and-after-action-audit.mjs --self-test
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED or input/usage failure

## Assurance boundary
This structural audit does not establish exercise realism, recovery capability, or achievement of stated recovery targets. Human reviewers must assess scenario quality, evidence authenticity, and actual operational performance. The input register is read-only; optional output contains the report only.

## Execution record
Scripts/docs-only. Runtime tests, Muse review, Actions, Pages, and live application verification are NOT RUN unless separately evidenced.
