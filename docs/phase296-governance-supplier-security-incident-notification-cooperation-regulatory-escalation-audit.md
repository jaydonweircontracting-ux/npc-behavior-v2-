# Phase 296 — Supplier Security-Incident Notification, Cooperation and Regulatory Escalation Audit

## Purpose
Provide a read-only evidence audit for supplier security incidents. The audit checks contractual notification requirements, elapsed notification time, notification content, supplier cooperation, escalation records, response coordination, and closure evidence. It does not decide legal reportability or replace counsel, privacy, security, or regulator judgment.

## Files
- Script: `scripts/phase296-governance-supplier-security-incident-notification-cooperation-regulatory-escalation-audit.mjs`
- Input: JSON register containing `suppliers` and `incidents` arrays.
- Output: JSON report with `schemaVersion: 1`, `readOnly: true`, `mutated: false`, status, summary, and issues.

## Input model
Each supplier should have a stable `id`.

Each incident may include:
- `id`, `supplierId`, `severity`, `status`
- `notificationObligation`: `required`, `deadlineRule`, `deadlineHours`
- `discoveredAt`, `notifiedAt` (ISO-8601 timestamps)
- `notificationDetails`: `incidentSummary`, `affectedServices`, `dataTypes`, `knownImpact`, `containmentStatus`, `contact`
- `evidence`: array of objects with `uri` or `reference`
- `cooperation`: `investigationSupport`, `evidencePreservation`, `statusUpdates`, `namedContact`
- `escalations`: array of `recipient`, `decision`, `at`, and optional `required`
- `response`: `containmentOwner`, `containmentActions`, `remediationOwner`, `remediationPlan`
- For closed incidents: `closedAt`, `closureRationale`, `lessonsLearned`

## Checks
1. Supplier and incident identity/link integrity.
2. Explicit notification-obligation decision and deadline rule/window.
3. Discovery and notification timestamps, timestamp ordering, and elapsed-time comparison against the supplied contractual window.
4. Presence of material notification details and traceable evidence references.
5. Supplier investigation support, evidence preservation, status updates, and accountable contact.
6. Escalation decisions with recipient, rationale/decision, and timestamp; required escalation timestamp validity.
7. Named containment/remediation owners, actions, and plan.
8. Closed-incident timestamp, closure rationale, and lessons learned.

The tool reports a late-notification condition as `REVIEW`; missing identity, required deadline, or required timestamps are `BLOCKED`. Missing supporting records generally produce `REVIEW`. A lack of escalation records is a review prompt, not a conclusion that a regulatory notice was required.

## Usage
```sh
node scripts/phase296-governance-supplier-security-incident-notification-cooperation-regulatory-escalation-audit.mjs --self-test
node scripts/phase296-governance-supplier-security-incident-notification-cooperation-regulatory-escalation-audit.mjs --input ./supplier-incident-register.json
node scripts/phase296-governance-supplier-security-incident-notification-cooperation-regulatory-escalation-audit.mjs --input ./supplier-incident-register.json --output ./phase296-report.json
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED

## Assurance boundary
This script performs local structural and timestamp checks only. It does not access external systems, validate authenticity of evidence, interpret contracts or statutes, determine jurisdiction-specific notification duties, or modify source records. A PASS means only that the supplied register met these defined checks; it is not a certification of incident response or legal compliance.
