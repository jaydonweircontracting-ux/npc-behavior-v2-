# Phase282 — Governance Crisis Command, Incident Escalation and Decision Authority Assurance Audit

## Purpose

Read-only review of incident command structure, severity classification, escalation routing, emergency decision authority, executive notification, command handoffs, situation reporting, exercises, and corrective actions.

The audit does not operate incident response systems, notify executives, authorize emergency actions, or validate the truth of evidence references.

## Run

```sh
node scripts/phase282-governance-crisis-command-incident-escalation-decision-authority-audit.mjs --self-test
node scripts/phase282-governance-crisis-command-incident-escalation-decision-authority-audit.mjs --input <register.json>
node scripts/phase282-governance-crisis-command-incident-escalation-decision-authority-audit.mjs --input <register.json> --output <report.json>
```

Paths must remain within the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage/path/parse error.

## Register structure

- `incidents[]`: `id`, `severity`, `status`, `openedAt`, `commander`, `commandStructureRef`, `currentSituationReportRef`, `executiveNotified`, `escalationRuleId`, and closure evidence fields
- `commandRoles[]`: `id`, `roleName`, `primaryOwner`, `backupOwner`, `authorityRef`, `critical`, `backupTested`
- `escalationRules[]`: `id`, `severity`, `thresholdDescription`, `targetRoleId`, `responseMinutes`
- `decisions[]`: `id`, `incidentId`, `decisionMaker`, `authorityRef`, `decidedAt`, `decision`, `rationale`, `evidenceRef`, optional `emergencyOverride` and `postEventReviewRef`
- `handoffs[]`: `id`, `incidentId`, `fromOwner`, `toOwner`, `handedOffAt`, `acceptanceEvidenceRef`, `critical`, `briefingEvidenceRef`
- `commandExercises[]`: `id`, `scenario`, `completedAt`, `outcome`, `evidenceRef`, `findingsRef`, `criticalScenario`
- `correctiveActions[]`: `id`, `owner`, `status`, `dueAt`, `closureEvidenceRef`

Use synthetic identifiers and evidence references; do not embed personal data, credentials, or confidential incident narratives.

## Checks

The audit flags empty or duplicate incident/role/rule/decision identifiers; missing severity, command ownership, command structure, situation reports, closure approval, role succession, role authority, escalation thresholds or targets; unknown escalation targets; missing executive notification for active critical incidents; incomplete decision authority, rationale or evidence; emergency overrides without post-event review; unaccepted handoffs; critical handoffs without briefing evidence; failed critical command exercises; and overdue or weakly evidenced corrective actions.

Critical or high findings produce BLOCKED. Medium findings are reported but do not independently block the result.

## Output and assurance boundary

Output includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation timestamp, record counts, severity counts, and stable issue codes. PASS means only that supplied register entries passed these programmed checks. It does not prove that command structures are effective, that an authority is legally valid, or that emergency response will succeed.

The self-test includes clean and negative fixtures and must be run separately before reporting test success. No production systems, game runtime files, or deployment configuration are modified.
