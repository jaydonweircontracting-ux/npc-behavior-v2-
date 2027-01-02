# Phase280 — Governance Business Impact Analysis, Criticality Classification and Recovery Prioritization Assurance Audit

## Purpose

Read-only review of a supplied business-impact register. It checks process inventory and accountability, impact categories, maximum tolerable disruption, recovery objectives, priority/tier mapping, dependencies, review cadence, and corrective actions.

The audit does not determine legally mandated retention or recovery periods, set business priorities, or test production recovery.

## Run

```sh
node scripts/phase280-governance-business-impact-analysis-criticality-prioritization-audit.mjs --self-test
node scripts/phase280-governance-business-impact-analysis-criticality-prioritization-audit.mjs --input <register.json>
node scripts/phase280-governance-business-impact-analysis-criticality-prioritization-audit.mjs --input <register.json> --output <report.json>
```

Paths must remain within the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage/path/parse error.

## Register structure

- `processes[]`: `id`, `owner`, `businessUnit`, `description`, `criticality`, `recoveryTier`, `biaRef`, `lastReviewedAt`, `reviewIntervalDays`
- `impactAssessments[]`: `id`, `processId`, `assessor`, `approver`, `assessedAt`, `approvedAt`, `impactCategories[]`, `maximumTolerableDisruptionHours`, `rtoHours`, `rpoHours`, `recoveryPriority`, optional review/approval and change-trigger fields
- `dependencies[]`: `id`, `processId`, `dependencyName`, `critical`, `impactIfUnavailable`, `contingencyRef`, `direction`
- `correctiveActions[]`: `id`, `owner`, `status`, `dueAt`, `closureEvidenceRef`

Use evidence references rather than embedding confidential business or personal data.

## Checks

The audit flags missing or duplicate process/BIA identifiers; missing process accountability and criticality; critical processes without recovery mapping; overdue classification reviews; missing assessment approval trace, impact categories, maximum tolerable disruption, recovery targets, or recovery priority; RTO beyond the tolerable disruption; overdue or change-triggered assessments; mismatch with approved RTO/RPO; unknown or incomplete dependencies; unassessed critical dependency contingencies; and overdue or weakly evidenced corrective-action closure.

Critical or high findings produce BLOCKED. Medium findings are reported but do not independently block the result.

## Output and assurance boundary

Output includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation timestamp, record counts, severity counts, and stable issue codes. PASS means only that the supplied register passed these programmed checks. It does not prove that impact estimates are accurate, recovery targets are achievable, or business priorities are appropriate.

The self-test includes clean and negative fixtures and must be run separately before reporting test success. No production systems, game runtime files, or deployment configuration are modified.
