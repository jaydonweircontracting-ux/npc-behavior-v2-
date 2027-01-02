# Phase 315 — Supplier Continuity Evidence Assurance Management Review, Decisions and Action Tracking Audit

## Purpose

Audit the traceability and completeness of management reviews covering supplier-continuity evidence assurance, including attendance, documented decisions, accountable actions, escalation and supporting records. The evaluator is deterministic and read-only.

## Script

`scripts/phase315-governance-supplier-continuity-evidence-assurance-management-review-decisions-action-tracking-audit.mjs`

## Input schema

One JSON object may contain these arrays:

- `managementReviews`: `id`, `title`, `heldAt`, `chair`, `scope`, `status`, `agendaReference`, `minutesReference`.
- `attendees`: `id`, `reviewId`, `name`, `role`, `participation`.
- `decisions`: `id`, `reviewId`, `decision`, `rationale`, `owner`, `decidedAt`, `status` (`approved`, `rejected`, `deferred`, `noted`), optional boolean `actionRequired`.
- `actionItems`: `id`, `reviewId`, optional `decisionId`, `description`, `owner`, `dueAt`, `status`; completed actions require `completedAt` and `completionEvidenceReference`.
- `escalations`: `id`, `reviewId`, optional `actionItemId`, `reason`, `escalatedTo`, `escalatedAt`, `status`; resolved escalations require `resolvedAt` and `resolutionReference`.
- `reviewEvidence`: `id`, `reviewId`, `reference`, `description`, `recordedBy`, `recordedAt`.

IDs must be unique within each register. Timestamps must be parseable. The evaluator accepts an explicit current-time value to make overdue-action checks deterministic.

## Checks

1. Review title, date, chair, scope, status, agenda and minutes references.
2. Attendee linkage and required identity/role/participation fields.
3. Decision linkage, rationale, owner, timestamp and supported status.
4. Action linkage to review and optional decision, owner, due date, overdue state and completion evidence.
5. Escalation linkage, reason, recipient, timestamp and resolution evidence.
6. Review evidence linkage and provenance fields.
7. Decisions explicitly requiring follow-up must have at least one linked action item.
8. Duplicate identifiers and unresolved cross-register references.

## Usage

```sh
node scripts/phase315-governance-supplier-continuity-evidence-assurance-management-review-decisions-action-tracking-audit.mjs --input register.json
node scripts/phase315-governance-supplier-continuity-evidence-assurance-management-review-decisions-action-tracking-audit.mjs --input register.json --output phase315-report.json
node scripts/phase315-governance-supplier-continuity-evidence-assurance-management-review-decisions-action-tracking-audit.mjs --self-test
```

## Output and exit codes

The JSON report contains `schemaVersion`, `readOnly`, `mutated`, `status`, `issues` and register counts, open-action count and overdue-action count.

- `PASS`: no findings.
- `REVIEW`: warnings only.
- `BLOCKED`: one or more errors.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED. Invalid input or runtime errors may terminate with another non-zero process error.

## Assurance boundary

The audit evaluates supplied records only. It does not determine whether the review was substantively adequate, whether attendees had appropriate authority, whether decisions were prudent, or whether actions were actually effective. Names and roles are not independently authenticated. A PASS does not establish that all relevant reviews or actions were supplied. Independent review of minutes, decision authority and completion evidence remains necessary. The script is local, makes no network calls and does not modify source registers.

## Execution record

The Git commit records source persistence only. Self-tests, external review, CI, deployment and operational management-review effectiveness checks are separate activities and must be reported independently.
