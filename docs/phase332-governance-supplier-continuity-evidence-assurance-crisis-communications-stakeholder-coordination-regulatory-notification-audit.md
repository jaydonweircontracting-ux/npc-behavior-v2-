# Phase 332 — Supplier Continuity Evidence Assurance: Crisis Communications, Stakeholder Coordination, and Regulatory Notification Audit

## Purpose
Review incident communication records for stakeholder coverage, required notification deadlines, delivery evidence, acknowledgement, failed-channel follow-up, and closure traceability.

## Input contract
- `incidents[]`: `id`, `description`, `severity` (low | medium | high | critical), `declaredAt`, `incidentLead`, `continuityImpact`, `status` (active | contained | recovered | closed); closed incidents require `closureEvidenceRef`, `closedBy`, `closedAt`.
- `communications[]`: `id`, `incidentId`, `stakeholder`, `role`, `requiredBy`, `sentAt`, `channel`, `messageRef`, `deliveryStatus` (delivered | failed | pending | not_required). Failed delivery requires `followUpActionRef`. Delivered communications record `acknowledgementStatus` (acknowledged | no_ack_required | pending); acknowledged communications require `acknowledgedBy`, `acknowledgedAt`.

Dates should be ISO-8601 timestamps. The supplied register is the only reference scope.

## Checks
1. Incident and communication identity, required metadata, severity, and lifecycle state.
2. Communication-to-incident traceability and required/sent timestamp comparison.
3. Delivery state and follow-up action for failed channels.
4. Acknowledgement status and evidence where acknowledged.
5. Overdue pending communication detection.
6. Presence of communication records for high/critical incidents.
7. Incident closure evidence.

## Usage
```sh
node scripts/phase332-governance-supplier-continuity-evidence-assurance-crisis-communications-stakeholder-coordination-regulatory-notification-audit.mjs --input crisis-register.json
node scripts/phase332-governance-supplier-continuity-evidence-assurance-crisis-communications-stakeholder-coordination-regulatory-notification-audit.mjs --input crisis-register.json --output phase332-report.json
node scripts/phase332-governance-supplier-continuity-evidence-assurance-crisis-communications-stakeholder-coordination-regulatory-notification-audit.mjs --self-test
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED or input/usage failure

## Assurance boundary
This structural audit does not determine legal notification obligations, identify every regulator or stakeholder, authenticate delivery, or assess the adequacy of crisis messaging. Accountable legal, compliance, communications, and continuity owners must establish jurisdiction-specific requirements and verify source records. The script does not modify the input register.

## Execution record
Scripts/docs-only change. Runtime tests, Muse review, Actions, Pages deployment, and live application verification are NOT RUN unless separately evidenced.
