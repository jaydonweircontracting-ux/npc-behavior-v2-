# Phase 409 — Evidence Retention, Legal Hold and Disposition Readiness Audit

## Purpose
A deterministic, read-only audit of evidence retention deadlines, legal holds, and disposition records. It identifies expired retention periods, incomplete accountability metadata, broken references, and attempted disposal while a legal hold is active. It does not delete, alter, or move evidence and does not determine legal obligations.

## Input
UTF-8 JSON object:
- `now`: required fixed date/time used as the audit clock.
- `evidence`: records with `id`, `owner`, `createdAt`, `retentionUntil`, optional `disposed`, and optional `dispositionId`.
- `legalHolds`: records with `id`, `owner`, `reason`, `startedAt`, optional `endedAt`, and `evidenceIds`.
- `dispositions`: records with `id`, `evidenceId`, `approvedBy`, `method`, and `completedAt`.

## Checks
- Missing and duplicate evidence, hold, and disposition identifiers.
- Invalid/future creation, retention, hold, and disposition dates.
- Missing evidence owner, hold owner/reason, and disposition approver/method.
- Unknown evidence/disposition references and multiple disposition declarations.
- Expired retention deadlines requiring disposition review.
- Evidence marked disposed without a disposition record.
- Disposition attempts against evidence covered by an active legal hold.

## Output
Returns `PASS`, `REVIEW`, or `BLOCKED`, severity counts, record totals, active-hold evidence count, and deterministic issue records. BLOCKED findings are assigned to invalid references, contradictory state, or legal-hold conflicts; REVIEW findings require human assessment.

## Safety and limitations
The audit is advisory and read-only. It does not interpret contracts, statutes, litigation scope, retention schedules, or jurisdiction-specific rules. A human records/legal owner must confirm the applicable schedule and hold scope before any disposition. A missing hold in the supplied input cannot be interpreted as proof that no hold exists.

## Execution
- `node scripts/phase409-evidence-retention-legal-hold-disposition-readiness-audit.mjs --self-test`
- `node scripts/phase409-evidence-retention-legal-hold-disposition-readiness-audit.mjs input.json [output.json]`

The self-test covers a clean fixture, an active-hold disposal conflict, and an expired retention deadline.
