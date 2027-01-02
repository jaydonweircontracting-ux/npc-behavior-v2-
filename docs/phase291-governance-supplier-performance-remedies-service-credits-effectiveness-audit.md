# Phase291 — Governance Supplier Performance Remedies, Service Credits and Effectiveness Audit

## Purpose
Read-only review of supplier breach remedies, contractual service credits, application evidence, timeliness, escalation, and closure effectiveness.

## Input
JSON object with a `remedies` array. Required fields: `id`, `supplier`, `breachReference`, `contractualRemedy`, `remedyOwner`, `status`, and `identifiedAt`. Optional fields: `dueAt`, `appliedAt`, `applicationEvidence`, `closureEvidence`, `effectivenessVerified`, `remedyType` (`service-credit` enables credit checks), `creditAmount`, `creditCurrency`, `creditApplied`, `creditEvidence`, `remedyRequired`, `waiverApproval`, `recoveryOutcome`, `escalationReference`, `customerNotificationRequired`, and `customerNotified`.

## Checks
- Required remedy traceability and unique identifiers.
- Date validity and due-date ordering.
- Application dates and evidence for applied remedies.
- Closure evidence and effectiveness verification.
- Overdue open remedies.
- Service-credit amount, currency, application and supporting evidence.
- Approval of waivers where a required remedy is not pursued.
- Escalation of unsuccessful remedies and required customer notification.

## Usage
```sh
node scripts/phase291-governance-supplier-performance-remedies-service-credits-effectiveness-audit.mjs --input remedies.json
node scripts/phase291-governance-supplier-performance-remedies-service-credits-effectiveness-audit.mjs --input remedies.json --output remedy-audit.json
node scripts/phase291-governance-supplier-performance-remedies-service-credits-effectiveness-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation/input errors.

## Assurance boundary
The script reviews supplied remedy metadata only. It does not interpret contractual entitlement, recalculate credits from source telemetry, confirm ledger postings, validate customer communications, or prove operational recovery. Independent contract, finance, and service-owner evidence review remains necessary.
