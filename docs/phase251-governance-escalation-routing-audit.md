# Phase251 — Governance Escalation Policy, Alert Routing and Delivery Acknowledgement Audit

## Purpose
A read-only register audit for escalation policy completeness, route readiness, notification delivery evidence, and acknowledgement traceability.

## Version 1 input
The JSON root requires `schemaVersion: 1` and arrays:
- `policies[]`: `id`, `alertClass`, `severity`, `escalationSteps[]`, `owner`, `reviewedBy`, `version`, `effectiveAt`, `enabled`. Each step has `afterMinutes` and `routeId`.
- `routes[]`: `id`, `channel`, `destination`, `primaryOwner`, `enabled`, `testStatus`.
- `deliveries[]`: `id`, `routeId`, `alertId`, `eventId`, UTC `attemptedAt`, `status`, optional `failureReason`, `providerReceipt`, `requiresAcknowledgement`, and `acknowledgementSlaMinutes`.
- `acknowledgements[]`: `id`, `deliveryId`, UTC `acknowledgedAt`, `actor`, and `evidenceReference`.

All timestamps use UTC ISO-8601 ending in `Z`. Escalation delays must be non-negative and strictly increasing. Delivery status is one of `accepted`, `delivered`, `failed`, or `unknown`.

## Audit rules
- Stable unique identifiers and valid policy-to-route references.
- Escalation steps, route destination, route owner, enabled state, and route test status.
- Independent policy owner/reviewer.
- Delivery attempt timestamp, status, alert/event identity, and failure/receipt evidence.
- Required acknowledgement presence, chronology, actor, evidence reference, and optional per-delivery SLA breach detection.
- Duplicate acknowledgements and undefined SLA are warnings; structural and required-acknowledgement failures block.

## CLI
```sh
node scripts/phase251-governance-escalation-routing-audit.mjs --input <register.json> [--output <report.json>]
node scripts/phase251-governance-escalation-routing-audit.mjs --self-test
```
Exit codes: `0` PASS, `1` BLOCKED, `2` invalid invocation, path, or JSON input.

## Assurance boundary
The evaluator inspects supplied JSON only. It does not contact paging, email, chat, ticketing, or monitoring systems; it cannot prove real-world delivery, recipient availability, or human response. PASS means the supplied records satisfy these structural checks, not that escalation operations are certified.
