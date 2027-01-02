# Phase 329 — Supplier Continuity Evidence Assurance: Exception Escalation, Threshold Breaches, Notification Timeliness, and Governance Resolution Audit

## Purpose
Audit exception records for defined severity and escalation deadlines, timely stakeholder notification, acknowledgement and delivery-failure follow-up, authorized governance decisions, and documented resolution.

## Input contract
Root JSON arrays:
- `exceptions[]`: `id`, `sourceRef`, `description`, `severity` (low | medium | high | critical), `trigger`, `owner`, `detectedAt`, `escalationDueAt`, `status` (open | escalated | investigating | resolved | closed), optional `escalationRecordRef`; closed items require `resolutionEvidenceRef`, `closedBy`, `closedAt`.
- `notifications[]`: `id`, `exceptionId`, `recipient`, `requiredBy`, `sentAt`, `channel`, `deliveryEvidenceRef`, `acknowledgementStatus` (pending | acknowledged | failed | not_required); acknowledged notices require `acknowledgedBy`, `acknowledgedAt`; failed notices require `failureActionRef`.
- `governanceResolutions[]`: `id`, `exceptionId`, `decisionAuthority`, `authorityBasis`, `decision` (accept | mitigate | reject | defer | close), `decisionAt`, `recordRef`; mitigate/defer decisions require `actionOwner`, `dueDate`.

Dates should be ISO-8601. References are validated against the supplied register only.

## Checks
1. Stable exception and notification IDs, required fields, valid severity and lifecycle states.
2. Escalation deadline breaches and mandatory escalation record references for high/critical exceptions.
3. Notification-to-exception traceability, required-versus-sent timing, and delivery evidence references.
4. Acknowledgement evidence and follow-up for failed notifications.
5. Governance resolution authority, rationale basis, decision type, date, and traceability.
6. Resolution record required for high/critical exceptions.
7. Closure evidence for closed exceptions.

## Usage
```sh
node scripts/phase329-governance-supplier-continuity-evidence-assurance-exception-escalation-threshold-breach-notification-governance-resolution-audit.mjs --input exception-register.json
node scripts/phase329-governance-supplier-continuity-evidence-assurance-exception-escalation-threshold-breach-notification-governance-resolution-audit.mjs --input exception-register.json --output phase329-report.json
node scripts/phase329-governance-supplier-continuity-evidence-assurance-exception-escalation-threshold-breach-notification-governance-resolution-audit.mjs --self-test
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED or input/usage failure

## Assurance boundary
This is a structural and date-based evidence review. It does not determine whether severity ratings, deadlines, recipients, or decisions are substantively appropriate, nor authenticate external records. Owners must validate the governing escalation policy and source evidence. The input is read-only; optional output contains only the audit report.

## Execution record
Scripts/docs-only change. Runtime tests, Muse review, Actions, Pages deployment, and live application verification are NOT RUN unless separately evidenced.
