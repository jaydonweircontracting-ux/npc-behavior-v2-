# Phase 377 — Supplier Recovery Readiness Independent Assurance and Evidence Quality Review

## Purpose

Provide deterministic, read-only metadata checks for independent assurance reviews, evidence provenance and quality records, sampling declarations, quality exceptions, and remediation follow-up. The audit makes gaps visible but does not itself perform assurance testing or authenticate artifacts.

## Input contract

Supply a UTF-8 JSON object containing optional arrays:

- `assuranceReviews`: `id`, `scope`, `reviewer`, `reviewerOrganization`, `independenceDeclaration`, `startedAt`, `completedAt`, `methodology`, `conclusion`; optional independence flags `reviewerIsControlOwner`, `reviewerIsEvidencePreparer`, `independenceStatus`, `independenceExceptionApprovalRef`, and `conclusionRationaleRef`.
- `evidenceItems`: `id`, `reviewId`, `description`, `sourceSystem`, `sourceOwner`, `collectedAt`, `evidenceRef`, `integrityReference`, `periodCovered`, `qualityStatus`; optional `integrityStatus`, `rejectionReason`, `refreshDueAt`.
- `sampleSelections`: `reviewId`, `populationDescription`, integer `populationSize`, integer `sampleSize`, `selectionMethod`, `selectionRationale`, and `selectedEvidenceIds`.
- `qualityExceptions`: `id`, `reviewId`, `evidenceId`, `issue`, `severity`, `disposition`, `owner`; open critical exceptions should include `escalationRef`.
- `remediationActions`: `id`, `exceptionId`, `owner`, `dueAt`, `status`; closed actions should include `closureEvidenceRef`.

Dates must be ISO-8601 strings. IDs are treated as exact, case-sensitive identifiers.

## Checks

1. Review identity, reviewer/organization/declaration metadata, chronology, conclusion rationale, and recorded independence conflicts or exceptions.
2. Evidence identifiers, linkage to reviews, provenance fields, collection dates, integrity failure metadata, stale/rejected quality dispositions, and refresh dates.
3. Sampling population and sample sizes, duplicate selections, selected-evidence linkage, and declared-versus-listed sample counts.
4. Quality exception linkage to both review and evidence; escalation reference for open critical exceptions.
5. Remediation ownership, exception linkage, due dates, overdue status, and closure evidence references.

## Results

- `PASS`: no metadata issues detected.
- `REVIEW`: one or more completeness or follow-up findings.
- `BLOCKED`: one or more blocker conditions, including duplicate identifiers, invalid chronology, independence conflicts, broken references, failed integrity metadata, unsupported critical exceptions, or overdue remediation.

The JSON report includes `readOnly: true`, `mutated: false`, issue codes and paths, record counts, and status. Exit codes are 0 for PASS/REVIEW, 1 for BLOCKED, and 2 for CLI usage errors.

## Usage

```sh
node scripts/phase377-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-independent-assurance-and-evidence-quality-review-audit.mjs --input register.json
node scripts/phase377-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-independent-assurance-and-evidence-quality-review-audit.mjs --input register.json --output report.json
node scripts/phase377-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-independent-assurance-and-evidence-quality-review-audit.mjs --self-test
```

## Assurance boundary

This utility only examines the supplied JSON metadata. It does not open or hash evidence artifacts, verify signatures, confirm source-system records, authenticate reviewers, determine whether independence declarations are truthful, judge sample representativeness, validate the quality of audit procedures, or establish that a remediation was effective. An integrity reference is only a recorded pointer; it is not a cryptographic verification. A PASS is not an independent assurance opinion, supplier certification, or operational readiness approval. Human assurance professionals must validate evidence and apply the organization's approved methodology.
