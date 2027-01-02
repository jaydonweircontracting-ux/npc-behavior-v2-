# Phase287 — Governance Fourth-Party, Subcontractor and Downstream Continuity Assurance Audit

## Purpose
Read-only audit of supplier-to-downstream-party relationships to identify visibility gaps, continuity evidence gaps, data-handling risks, missing contractual flow-downs, concentration exposure, and transition weaknesses.

## Input
JSON object containing a `relationships` array. Required fields: `id`, `primarySupplier`, `downstreamParty`, `service`, `owner`, `criticality` (`critical|high|medium|low`), `visibility`, `continuityEvidence`, and `lastReviewedAt`. Optional fields: `assessed`, `dataAccess`, `dataHandlingTerms`, `subcontractingAllowed`, `flowDownObligations`, `concentrationRisk`, `alternativeOrMitigation`, `reviewOverdue`, `exitDependency`, and `transitionPlan`.

## Checks
- Required relationship metadata and unique IDs.
- Criticality vocabulary and downstream visibility.
- Linked continuity evidence and assessment of critical parties.
- Data-handling terms where downstream parties access data.
- Flow-down obligations where subcontracting is permitted.
- Concentration mitigation and overdue-review detection.
- Transition plans for downstream exit dependencies.

## Usage
```sh
node scripts/phase287-governance-fourth-party-subcontractor-continuity-assurance-audit.mjs --input downstream-register.json
node scripts/phase287-governance-fourth-party-subcontractor-continuity-assurance-audit.mjs --input downstream-register.json --output downstream-audit.json
node scripts/phase287-governance-fourth-party-subcontractor-continuity-assurance-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation/input errors.

## Assurance boundary
The audit evaluates supplied relationship records only. It does not discover hidden subcontractors, verify contractual enforceability, inspect data flows, test continuity, or certify third-party resilience. Independent supplier attestations, contract review, and technical evidence remain necessary.
