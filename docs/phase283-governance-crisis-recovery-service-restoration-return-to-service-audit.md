# Phase283 — Governance Crisis Recovery, Service Restoration and Return-to-Service Assurance Audit

## Purpose

Read-only review of recovery execution records, restored-service ownership and state, restoration validation, return-to-service approval, stakeholder updates, and post-recovery corrective actions.

The audit does not restore systems, change service routing, authorize a return to production, or contact stakeholders.

## Run

```sh
node scripts/phase283-governance-crisis-recovery-service-restoration-return-to-service-audit.mjs --self-test
node scripts/phase283-governance-crisis-recovery-service-restoration-return-to-service-audit.mjs --input <register.json>
node scripts/phase283-governance-crisis-recovery-service-restoration-return-to-service-audit.mjs --input <register.json> --output <report.json>
```

Paths must remain within the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage/path/parse error.

## Register structure

- `recoveries[]`: `id`, `incidentId`, `recoveryLead`, `status`, `startedAt`, `dueAt`, `completedAt`, `completionEvidenceRef`, `critical`, `postRecoveryReviewRequired`, `postRecoveryReviewRef`
- `services[]`: `id`, `recoveryId`, `serviceOwner`, `restorationState`, `critical`, `validationId`
- `restorationValidations[]`: `id`, `serviceId`, `validator`, `validatedAt`, `testScope`, `outcome`, `evidenceRef`, `findingsRef`, `criticalService`
- `returnToServiceApprovals[]`: `id`, `serviceId`, `approver`, `authorityRef`, `approvedAt`, `validationRef`, optional emergency exception fields
- `stakeholderUpdates[]`: `id`, `incidentId`, `audience`, `sentAt`, `messageEvidenceRef`
- `correctiveActions[]`: `id`, `owner`, `status`, `dueAt`, `closureEvidenceRef`

Use synthetic identifiers and evidence references; do not embed personal information, credentials, or confidential incident details.

## Checks

The audit flags incomplete/duplicate recovery records, missing recovery leads or completion evidence, overdue recovery, missing post-recovery reviews, unknown recovery/service/validation links, missing restored-service ownership or state, critical services without validation, incomplete validation evidence, failed critical-service validation, return-to-service approvals without authority or passed-validation references, emergency exceptions without rationale, incomplete stakeholder updates, and overdue or weakly evidenced corrective actions.

Critical or high findings produce BLOCKED. Medium findings are reported but do not independently block the result.

## Output and assurance boundary

Output includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation timestamp, record counts, severity counts, and stable issue codes. PASS means only that supplied register entries passed these programmed checks. It does not prove service integrity, data correctness, operational capacity, or the safety of a production cutover.

The self-test includes clean and negative fixtures and must be run separately before reporting test success. No production systems, game runtime files, or deployment configuration are modified.
