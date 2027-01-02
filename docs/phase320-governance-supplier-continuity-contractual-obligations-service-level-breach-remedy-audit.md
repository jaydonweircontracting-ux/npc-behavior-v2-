# Phase 320 — Supplier Continuity Evidence Assurance Contractual Obligations, Service-Level Commitments, Breach Monitoring and Remedy Tracking Audit

## Purpose
Provide a local, read-only audit of supplier contract records, contractual obligations, service-level commitments, measurement evidence, breach handling, remedies and formal notices.

## Files and operating mode
- Script: `scripts/phase320-governance-supplier-continuity-contractual-obligations-service-level-breach-remedy-audit.mjs`
- Input: local UTF-8 JSON register.
- Output: JSON report.
- No network calls and no source-register mutation.

## Input schema
All collections are optional arrays; absent arrays are treated as empty:
- `suppliers`: supplier lookup records with `id`.
- `contracts`: `id`, `supplierId`, `owner`, `version`, `effectiveAt`, optional `expiresAt`, `status`, `evidenceId`.
- `obligations`: `id`, `contractId`, `description`, `responsibleParty`, `partyType` (`supplier|customer|shared`), `dueRule` or `dueAt`, `status`, optional `completionEvidenceId`.
- `slas`: `id`, `contractId`, `name`, `unit`, numeric `target`, `direction` (`higher|lower|equal`), `measurementWindow`, `status`, `owner`.
- `measurements`: `id`, `slaId`, `periodStart`, `periodEnd`, numeric `value`, `evidenceId`.
- `breaches`: `id`, `contractId`, `description`, `detectedAt`, `severity`, `owner`, `status`, optional `closedAt`, `closureEvidenceId`.
- `remedies`: `id`, `breachId`, `type`, `owner`, `dueAt`, `status`, optional `completionEvidenceId`.
- `notices`: `id`, `contractId`, `noticeType`, `issuedAt`, `recipient`, `deliveryEvidenceId`.

Dates must be parseable by JavaScript `Date.parse`. Exported `evaluate(input, nowValue)` accepts a fixed timestamp for deterministic checks; CLI execution defaults to the machine clock.

## Checks
1. Contract identity, supplier linkage, owner, version, term dates, active-expired state and evidence.
2. Obligation linkage, description, accountable party, due date/rule, overdue status and completion evidence.
3. SLA definition, measurement unit, target, direction, measurement window and ownership.
4. Measurement period, numeric value, evidence and target attainment.
5. Breach identity, contract linkage, severity, detection, ownership and closure evidence.
6. Remedy linkage, type, ownership, due date, overdue state and completion evidence.
7. Contract notice linkage, type, issue date, recipient and delivery evidence.

## Usage
```sh
node scripts/phase320-governance-supplier-continuity-contractual-obligations-service-level-breach-remedy-audit.mjs --input contract-register.json
node scripts/phase320-governance-supplier-continuity-contractual-obligations-service-level-breach-remedy-audit.mjs --input contract-register.json --output contract-audit.json
node scripts/phase320-governance-supplier-continuity-contractual-obligations-service-level-breach-remedy-audit.mjs --self-test
```

## Status and exit codes
- `PASS`: no findings.
- `REVIEW`: non-blocking findings exist, such as missed SLA targets.
- `BLOCKED`: one or more error findings exist.
- Exit codes: `0` PASS, `1` REVIEW, `2` BLOCKED. Invalid invocation or malformed JSON raises an execution error.

## Assurance boundary
This audit checks only the supplied structured records. It does not interpret contract law, determine whether a breach is legally established, verify notice service, calculate remedies or damages, or establish that an SLA measurement is authentic. A PASS is not legal advice, certification or proof of contractual performance.
