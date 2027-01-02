# Phase281 — Governance Crisis Communications and Stakeholder Notification Assurance Audit

## Purpose

Read-only review of crisis communication plans, stakeholder audiences, escalation and message approval, response-role coverage, communication channel resilience, exercise outcomes, and corrective actions.

The audit does not send messages, contact stakeholders, make legal notification decisions, or validate the actual availability of communication systems.

## Run

```sh
node scripts/phase281-governance-crisis-communications-stakeholder-notification-audit.mjs --self-test
node scripts/phase281-governance-crisis-communications-stakeholder-notification-audit.mjs --input <register.json>
node scripts/phase281-governance-crisis-communications-stakeholder-notification-audit.mjs --input <register.json> --output <report.json>
```

Paths must remain within the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage/path/parse error.

## Register structure

- `crisisPlans[]`: `id`, `owner`, `scope`, `approver`, `approvedAt`, `audienceGroups[]`, `escalationCriteriaRef`, `messageApprovalProcessRef`, `lastReviewedAt`, `reviewIntervalDays`, optional regulatory notification procedure fields
- `responseRoles[]`: `id`, `roleName`, `primaryOwner`, `backupOwner`, `authorityRef`
- `communicationChannels[]`: `id`, `channelName`, `owner`, `critical`, `fallbackChannelRef`, `availabilityEvidenceRef`, `testedAt`, `testIntervalDays`
- `communicationExercises[]`: `id`, `planId`, `completedAt`, `scenario`, `outcome`, `evidenceRef`, `findingsRef`, `criticalPlan`
- `correctiveActions[]`: `id`, `owner`, `status`, `dueAt`, `closureEvidenceRef`

Use synthetic identifiers and evidence references; do not embed confidential incident details or personal contact information.

## Checks

The audit flags missing or duplicate plans and roles; incomplete plan ownership, approval, audience mapping, escalation criteria, or message approval; overdue plan reviews; missing regulatory-notification decision procedures where required; absent primary/backup role coverage; critical channels without fallback or current test evidence; exercises without traceable scope/outcome/evidence; failed critical-plan exercises; and overdue or weakly evidenced corrective actions.

Critical or high findings produce BLOCKED. Medium findings are reported but do not independently block the result.

## Output and assurance boundary

Output includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation timestamp, record counts, severity counts, and stable issue codes. PASS means only that supplied register entries passed these programmed checks. It does not prove that communications will be delivered, that audience lists are complete, or that statutory notification obligations have been correctly interpreted.

The self-test includes clean and negative fixtures and must be run separately before reporting test success. No production systems, game runtime files, or deployment configuration are modified.
