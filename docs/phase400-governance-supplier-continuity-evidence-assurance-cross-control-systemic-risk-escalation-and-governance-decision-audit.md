# Phase 400 — Cross-Control Systemic Risk Escalation and Governance Decision Audit

## Purpose
Assess whether recorded dependencies between controls form cross-control clusters, whether high residual-risk clusters have recorded escalation, and whether escalation acknowledgement and governance decisions have minimum traceability. The audit is deterministic and read-only.

## Input
- `controls[]`: `id`, `owner`, `residualRiskScore`, optional `status`.
- `dependencies[]`: `fromControlId`, `toControlId`, optional `id`. Dependencies are treated as undirected links for cluster analysis.
- `escalations[]`: `id`, `controlId`, `raisedAt`, `recipient`, `rationale`, optional `acknowledgedAt`, `decisionDueAt`, `decisionAt`.
- `decisions[]`: `id`, `escalationId`, `decidedAt`, `authority`, `outcome`, `rationale`.
- Optional `policy.highResidualRiskScore` (default 8) and `policy.maxAcknowledgementDays` (default 7).

## Checks
1. Duplicate control, escalation, and decision identifiers.
2. Unknown, self-referential, or duplicate dependency links.
3. Missing control ownership and invalid residual risk scores.
4. Connected control clusters and high-residual-risk cluster escalation coverage.
5. Escalation date validity, recipient/rationale completeness, acknowledgement order and ageing.
6. Overdue decision deadlines where no decision date is recorded.
7. Governance decision linkage, date, authority, outcome, and rationale completeness.

## Output and exit codes
The report contains read-only flags, status, issues, summary counts, dependency clusters, escalation rows, and decision rows. Status is `PASS`, `REVIEW`, or `BLOCKED`; duplicate identifiers are blockers. CLI exit codes are 0, 1, and 2 respectively.

## Usage
```sh
node scripts/phase400-governance-supplier-continuity-evidence-assurance-cross-control-systemic-risk-escalation-and-governance-decision-audit.mjs --input register.json
node scripts/phase400-governance-supplier-continuity-evidence-assurance-cross-control-systemic-risk-escalation-and-governance-decision-audit.mjs --self-test
```

## Limitations
Dependency clusters are only as complete as the supplied register; links are interpreted as undirected. A numeric risk score and escalation record are metadata, not independent risk validation or proof that an escalation was delivered. Recorded authority, decisions, acknowledgement, and rationale are not independently authenticated. No control, escalation, notification, or workflow is changed or executed.
