# Phase 318 — Supplier Continuity Evidence Assurance Third-Party Training Providers, External Qualifications and Competency Evidence Validation Audit

## Purpose
Assess the integrity and traceability of external training providers, qualifications, verification records, provider-delivered courses, training deliveries, contractual authority, provider reviews and provider personnel credentials.

## Files and operating mode
- Script: `scripts/phase318-governance-supplier-continuity-third-party-training-provider-external-qualification-validation-audit.mjs`
- Input: local UTF-8 JSON register.
- Output: JSON audit report.
- The script is deterministic when supplied a fixed evaluation timestamp, read-only, and makes no network calls.

## Input schema
All collections are optional arrays; absent arrays are treated as empty.
- `providers`: `id`, `name`, `owner`, `status` (`active|suspended|expired|terminated|pending`), `scope`, optional `riskTier`.
- `qualifications`: `id`, `providerId`, `name`, `issuer`, `credentialNumber`, `issuedAt`, optional `expiresAt`, `status`, `evidenceId`.
- `verifications`: `id`, `qualificationId`, `verifier`, `verifiedAt`, `result` (`verified|rejected|pending`), optional `sourceReference`, `evidenceId`.
- `courses`: `id`, `providerId`, `title`, `version`, `competency`, `status`, optional `approvedAt`, `approvalEvidenceId`.
- `deliveries`: `id`, `courseId`, `providerId`, `deliveredAt`, `facilitator`, `attendanceEvidenceId`, `status`, optional `outcomeEvidenceId`.
- `contracts`: `id`, `providerId`, `effectiveAt`, optional `expiresAt`, `status`, `scope`, `evidenceId`.
- `providerReviews`: `id`, `providerId`, `reviewer`, `dueAt`, optional `completedAt`, `outcome`, `evidenceId`.
- `personnel`: `id`, `providerId`, `name`, `role`, optional `credentialId`.

Dates must be parseable by JavaScript `Date.parse`. The exported `evaluate(input, nowValue)` accepts an injected timestamp; CLI execution uses the machine clock.

## Checks
1. Provider identity, duplicate records, internal accountability, service scope and status.
2. Qualification identity, issuer, credential reference, issue/expiry lifecycle and evidence.
3. Independent verification metadata, source reference, result and evidence traceability.
4. Provider course ownership, version, competency mapping and approval evidence.
5. Training delivery linkage, facilitator, date, attendance and outcome evidence.
6. Contract/provider linkage, scope, effective/expiry ordering and expired-active conditions.
7. Periodic provider review ownership, deadlines, outcomes and evidence.
8. Provider personnel identity, role and qualification references.

## Usage
```sh
node scripts/phase318-governance-supplier-continuity-third-party-training-provider-external-qualification-validation-audit.mjs --input provider-register.json
node scripts/phase318-governance-supplier-continuity-third-party-training-provider-external-qualification-validation-audit.mjs --input provider-register.json --output provider-audit.json
node scripts/phase318-governance-supplier-continuity-third-party-training-provider-external-qualification-validation-audit.mjs --self-test
```

## Status and exit codes
- `PASS`: no findings.
- `REVIEW`: non-blocking findings exist.
- `BLOCKED`: one or more error findings exist.
- Exit codes: `0` PASS, `1` REVIEW, `2` BLOCKED. Invalid invocation or malformed JSON raises an execution error.

## Assurance boundary
This tool checks supplied records and references only. It does not contact qualification issuers, confirm accreditation, establish provider competence, or prove source evidence authentic. Independent external verification remains necessary. A PASS is not certification, legal advice or a determination of training effectiveness.
