# Phase 401 — Systemic Risk Treatment Prioritization and Accountability Audit

## Purpose
Review treatment coverage and prioritization for recorded risks, including ownership, resource commitments, deadlines, dependencies, and observed residual-risk reduction. This is a deterministic, read-only metadata audit.

## Input
- `risks[]`: `id`, `owner`, `residualRiskScore`, optional `status`.
- `treatments[]`: `id`, `riskId`, `priorityRank`, `owner`, `dueAt`, `status`, `resourceCommitment`; optional `handoffReference`, `baselineResidualRiskScore`, `targetResidualRiskScore`, `actualResidualRiskScore`, `validatedAt`, and `validationEvidence[]`.
- `dependencies[]`: optional risk dependency records with `id`, `riskId`, and `dependsOnRiskId`.
- Optional `policy.highResidualRiskScore` (default 8), `policy.overdueGraceDays` (default 0), `policy.minimumResidualRiskReduction` (default 1), and `policy.maxPriorityRank` (default 5).

## Checks
1. Duplicate IDs and unknown risk references.
2. Missing risk/treatment owners, deadlines, resource commitments, and invalid priority ranks.
3. High residual-risk items without treatment and priority mismatch against the configured risk threshold.
4. Undocumented risk-owner to treatment-owner handoffs.
5. Overdue treatment plans and malformed/self-referential dependencies.
6. Baseline, target, and actual residual-risk comparisons, including unmet reduction targets.
7. Closure validation date and evidence-reference completeness.

## Output
The report contains a status of `PASS`, `REVIEW`, or `BLOCKED`, issue details, summary metrics, risk-treatment coverage, and normalized treatment records. Duplicate identifiers are blockers. CLI exit codes are 0 for PASS, 1 for REVIEW, and 2 for BLOCKED or invalid invocation.

## Usage
```sh
node scripts/phase401-governance-supplier-continuity-evidence-assurance-systemic-risk-treatment-prioritization-and-accountability-audit.mjs --input register.json
node scripts/phase401-governance-supplier-continuity-evidence-assurance-systemic-risk-treatment-prioritization-and-accountability-audit.mjs --self-test
```

## Limitations
Priority rank is compared with a configurable threshold; this audit does not calculate an authoritative risk ranking. Resource commitments are checked for presence and basic validity, not sufficiency. Dependencies are reported, not solved as a scheduling graph. Risk scores, owner assignments, completion states, and evidence references are supplied metadata and are not independently verified. The audit does not change records, allocate resources, send escalations, or execute remediation.
