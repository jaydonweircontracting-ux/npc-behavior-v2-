# Phase 317 — Supplier Continuity Evidence Assurance Training, Role Competency, Awareness and Attestation Audit

## Purpose
Audit whether active personnel have assigned accountable roles, whether role competency requirements are defined, and whether training, assessment, policy awareness, and attestation records are traceable and current.

## Files and operating mode
- Script: `scripts/phase317-governance-supplier-continuity-training-role-competency-awareness-attestation-audit.mjs`
- Input: local UTF-8 JSON register.
- Output: JSON findings report.
- Read-only: no network calls, source writes, or runtime changes.

## Input schema
Optional arrays (missing arrays are treated as empty):
- `people`: `id`, `name`, `status`, `roleIds[]`.
- `roles`: `id`, `title`, `owner`.
- `requirements`: `id`, `roleId`, `competency`, `level` (`required|recommended`), optional `validityMonths`.
- `courses`: `id`, `title`, `version`, `owner`, `status`, `effectiveAt`.
- `completions`: `id`, `personId`, `courseId`, `completedAt`, `result`, `evidenceId`.
- `assessments`: `id`, `personId`, `competency`, `assessor`, `assessedAt`, `expiresAt`, `result`, `evidenceId`.
- `attestations`: `id`, `personId`, `policyId`, `attestedAt`, `statementVersion`, `status`, optional `evidenceId`.
- `sessions`: `id`, `courseId`, `scheduledAt`, `status`, optional `completedAt`, `facilitator`.

Dates must be parseable by JavaScript `Date.parse`. The exported `evaluate(input, nowValue)` accepts an injected timestamp for deterministic evaluation; CLI use defaults to the machine clock.

## Checks
1. Person and role identity, accountable role ownership and role assignment references.
2. Competency requirement identity, role linkage and valid requirement level.
3. Course identity, version, owner and active-course effective date.
4. Completion identity, person/course linkage, date, result and evidence reference.
5. Assessment person/competency linkage, assessor, dates, result, expiry and evidence.
6. Current required competencies for each active person-role assignment.
7. Policy awareness/attestation identity, policy reference, date, statement version and evidence.
8. Training session course linkage, scheduling, completion date and facilitator.

## Usage
```sh
node scripts/phase317-governance-supplier-continuity-training-role-competency-awareness-attestation-audit.mjs --input training-register.json
node scripts/phase317-governance-supplier-continuity-training-role-competency-awareness-attestation-audit.mjs --input training-register.json --output training-audit.json
node scripts/phase317-governance-supplier-continuity-training-role-competency-awareness-attestation-audit.mjs --self-test
```

## Status and exit codes
- `PASS`: no findings.
- `REVIEW`: one or more non-blocking findings.
- `BLOCKED`: one or more error findings.
- Exit codes: `0` PASS, `1` REVIEW, `2` BLOCKED. Invalid arguments or malformed JSON produce an execution error.

## Assurance boundary
This audit evaluates only the supplied register data and programmed checks. It does not establish that training was effective, assessors were independent, evidence is authentic, or legal/regulatory obligations are satisfied. Completeness of personnel, roles, competencies, courses and policies must be confirmed independently. A PASS is not certification.
