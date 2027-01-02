# Phase294 — Governance Supplier Subcontracting, Subprocessor Approval and Fourth-Party Change Control Audit

## Purpose
Read-only assessment of supplier downstream-party inventories, prior authorization, change notification, fourth-party risk, contractual flow-downs, and removal/replacement traceability.

## Input
JSON object with a `subcontractors` array. Required fields: `id`, `supplier`, `downstreamParty`, `service`, `relationshipType`, `dataAccess`, `riskTier`, `owner`, and `status`. Optional fields: `identifiedAt`, `authorizationRequired`, `priorApprovalRequired`, `approved`, `approvedAt`, `approvalReference`, `effectiveAt`, `notificationRequired`, `notifiedAt`, `dataCategories`, `riskAssessmentRequired`, `riskAssessmentCompleted`, `flowDownRequired`, `flowDownConfirmed`, `reviewDueAt`, `removalEvidence`, `replacementOf`, and `replacementApprovalReference`.

## Checks
- Downstream-party inventory completeness and unique IDs.
- Required authorization and evidence that prior approval preceded effectiveness.
- Required notification timestamps.
- Defined data categories where access exists.
- Fourth-party risk assessment completion.
- Required contractual flow-down confirmation.
- Review currency, removal evidence, and replacement approval traceability.

## Usage
```sh
node scripts/phase294-governance-supplier-subcontracting-subprocessor-approval-fourth-party-change-control-audit.mjs --input downstream-register.json
node scripts/phase294-governance-supplier-subcontracting-subprocessor-approval-fourth-party-change-control-audit.mjs --input downstream-register.json --output downstream-audit.json
node scripts/phase294-governance-supplier-subcontracting-subprocessor-approval-fourth-party-change-control-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation/input errors.

## Assurance boundary
The audit evaluates supplied metadata only. It does not discover undisclosed subcontractors, interpret legal consent clauses, authenticate approvals, inspect data flows, or verify contractual execution. Independent contract, privacy, security, and supplier evidence review remains necessary.
