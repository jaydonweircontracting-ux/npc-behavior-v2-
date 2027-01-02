# Phase252 — Governance Incident Response Timeline, Ownership and Resolution Audit

## Purpose
Read-only structural review of incident ownership, event chronology, acknowledgement, containment, resolution and evidence traceability.

## Version 1 register
Root object requires `schemaVersion: 1` and:
- `owners[]`: unique `id`, `name`, `role`.
- `incidents[]`: unique `id`, `severity`, `status`, `summary`, `commander`, UTC `detectedAt`, and, when resolved, UTC `resolvedAt` plus `resolutionEvidence`.
- `events[]`: unique `id`, `incidentId`, UTC `occurredAt`, `type`, `actor`, optional `ownerId`, and `evidenceReference`.

Event types used for key lifecycle checks are `acknowledged`, `containment_started`, and `resolved`. Timestamps must be ISO-8601 UTC values ending in Z.

## Checks
- Required sections, unique identifiers, and valid incident/event/owner references.
- Incident commander, classification and detection timestamp.
- Event actor, type, chronology and evidence reference.
- Presence of linked event trail; acknowledgement and containment milestones.
- Resolved incident timestamp, resolution evidence and explicit resolved event.
- Events before detection or after recorded resolution are flagged.

Missing critical structure, broken references or invalid chronology block. Missing optional evidence and milestones are warnings where specified.

## CLI
```sh
node scripts/phase252-governance-incident-response-audit.mjs --input <register.json> [--output <report.json>]
node scripts/phase252-governance-incident-response-audit.mjs --self-test
```
Exit codes: 0 PASS, 1 BLOCKED, 2 invalid invocation, path or JSON.

## Assurance boundary
This utility evaluates only the supplied register. It does not connect to incident-management systems, establish actual response times, verify human actions, or authenticate evidence. A PASS is a structural result, not an operational incident-response certification.
