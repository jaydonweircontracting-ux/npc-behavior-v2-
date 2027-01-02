# Phase 319 — Supplier Continuity Evidence Assurance Supplier Assurance Oversight, Performance and Recertification Audit

## Purpose
Audit supplier assurance decisions, oversight review cadence, measurable performance, certification currency, recertification decisions and corrective-action closure evidence.

## Files and operating mode
- Script: `scripts/phase319-governance-supplier-continuity-supplier-assurance-oversight-performance-recertification-audit.mjs`
- Input: local UTF-8 JSON register.
- Output: JSON findings report.
- Read-only; no network access or source-register mutation.

## Input schema
Optional arrays (missing arrays are treated as empty):
- `suppliers`: `id`, `name`, `owner`, `status` (`active|conditional|suspended|exited|pending`), optional `criticality`.
- `assessments`: `id`, `supplierId`, `assessor`, `assessedAt`, `decision` (`approved|conditional|rejected|pending`), `evidenceId`, optional `expiresAt`.
- `reviews`: `id`, `supplierId`, `reviewer`, `dueAt`, optional `completedAt`, `outcome`, `evidenceId`.
- `metrics`: `id`, `name`, numeric `target`, `direction` (`higher|lower|equal`).
- `observations`: `id`, `supplierId`, `metricId`, `observedAt`, numeric `value`, `evidenceId`.
- `certifications`: `id`, `supplierId`, `name`, `issuer`, `issuedAt`, `expiresAt`, `status`, `evidenceId`.
- `recertifications`: `id`, `supplierId`, `owner`, `dueAt`, `status`, optional `completedAt`, `decision`, `evidenceId`.
- `actions`: `id`, `supplierId`, `owner`, `dueAt`, `status`, optional `closureEvidenceId`.

Dates must be parseable by JavaScript `Date.parse`. Exported `evaluate(input, nowValue)` supports an injected timestamp for deterministic evaluation; CLI mode uses the machine clock.

## Checks
1. Supplier identity, ownership, status and criticality classification.
2. Assurance assessment linkage, decision, assessor, evidence and expiry.
3. Periodic oversight review assignment, due dates, completion outcomes and evidence.
4. Performance metric targets and direction, observation integrity and target attainment.
5. Certification issuer, lifecycle dates, currency and evidence.
6. Recertification ownership, deadlines, completion decisions and supporting evidence.
7. Corrective-action ownership, deadlines, overdue state and closure evidence.

## Usage
```sh
node scripts/phase319-governance-supplier-continuity-supplier-assurance-oversight-performance-recertification-audit.mjs --input supplier-assurance.json
node scripts/phase319-governance-supplier-continuity-supplier-assurance-oversight-performance-recertification-audit.mjs --input supplier-assurance.json --output supplier-assurance-audit.json
node scripts/phase319-governance-supplier-continuity-supplier-assurance-oversight-performance-recertification-audit.mjs --self-test
```

## Status and exit codes
- `PASS`: no findings.
- `REVIEW`: non-blocking findings exist.
- `BLOCKED`: one or more errors exist.
- Exit codes: `0` PASS, `1` REVIEW, `2` BLOCKED. Invalid invocation or malformed JSON raises an execution error.

## Assurance boundary
The audit evaluates only supplied records and defined checks. It does not independently validate supplier claims, test actual service delivery, authenticate certificates, or establish compliance. A PASS is not certification or proof of supplier performance. Register population completeness and source authenticity require separate controls.
