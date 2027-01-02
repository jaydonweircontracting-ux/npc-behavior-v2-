# Phase253 — Governance Incident Reopening, Recurrence Classification and Corrective-Action Effectiveness Audit

## Purpose
Read-only review of reopened incidents, recurrence classification, corrective-action implementation, and independent effectiveness verification.

## Version 1 register
Root requires `schemaVersion: 1` and arrays:
- `incidents[]`: unique `id`, `status`, optional UTC `resolvedAt`, optional `rootCauseReference`.
- `reopenings[]`: unique `id`, `incidentId`, UTC `reopenedAt`, `reason`, `authorizedBy`, `evidenceReference`, `status` (`open` or `closed`).
- `recurrences[]`: unique `id`, `incidentId`, optional `relatedIncidentId`, UTC `occurredAt`, `classification`, `classifiedBy`, `classificationEvidence`.
- `correctiveActions[]`: unique `id`, `incidentId`, `owner`, `description`, UTC `dueAt`, `status`, optional `implementationEvidence`.
- `effectivenessReviews[]`: unique `id`, `correctiveActionId`, UTC `reviewedAt`, `reviewer`, `evidenceReference`, `result`, `measurementMethod`, `observationWindow`.

Recurrence classifications: `same_root_cause`, `related_cause`, `unrelated`, `undetermined`. Action statuses: `planned`, `in_progress`, `implemented`, `verified`, `cancelled`. Review results: `effective`, `partially_effective`, `ineffective`, `inconclusive`.

## Checks
- Reopening authorization, rationale, evidence, status and chronology.
- Recurrence references, classification, classifier and supporting evidence.
- Corrective-action ownership, due date, status and implementation evidence.
- Effectiveness review traceability, measurement method and observation window.
- Separation of duties: action owner cannot be the effectiveness reviewer.
- A verified action requires a review; an ineffective action cannot remain verified.
- Reopened incident state must correspond to an open reopening record.

## CLI
```sh
node scripts/phase253-governance-reopening-recurrence-audit.mjs --input <register.json> [--output <report.json>]
node scripts/phase253-governance-reopening-recurrence-audit.mjs --self-test
```
Exit codes: 0 PASS, 1 BLOCKED, 2 invalid invocation, path or JSON.

## Assurance boundary
Only supplied JSON is evaluated. The utility does not reopen incidents, execute corrective actions, validate external evidence, or establish that a recurrence was prevented in production. PASS is a register-structure result only.
