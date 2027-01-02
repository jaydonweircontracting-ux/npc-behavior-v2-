# Phase 339 — Independent Evidence Sampling, Validation, and Attestation Audit

## Purpose
Assess whether supplier assurance claims are supported by a defined evidence population, documented sampling, independent validation, findings, and current attestation.

## Input
JSON object with a `samples` array and optional `policy.attestationMaxAgeDays` (default 365). Each sample may include `sampleId`, `supplierId`, `assuranceDomain`, `samplingMethod`, `sampleSize`, `populationSize`, `evidenceSetId`, `evidencePreparer`, `validator`, `validationOutcome`, `findingId`, `validationEvidenceId`, `attestationId`, `attestedBy`, `attestedAt`, `attestationStatus`, `scopeChanged`, and `revalidationCompleted`.

## Checks
1. Unique sample identity, supplier, and assurance scope.
2. Sampling method, sample size, population size, and population consistency.
3. Evidence-set traceability.
4. Validator independence from evidence preparation.
5. Validation outcome and supporting evidence.
6. Finding linkage for failed samples.
7. Attestation identity, authority, date, status, and freshness.
8. Revalidation after material scope changes.

## Status and limitations
- `PASS`: no issues detected in supplied records.
- `REVIEW`: sampling, independence, validation, or attestation evidence is incomplete.
- `BLOCKED`: invalid population sizing, failed samples without findings, or revoked attestations exist.

This is a read-only evidence-quality audit. It does not independently inspect underlying evidence, establish statistical confidence, verify the validator's actual independence, or authenticate supplier attestations. Sampling methodology and required confidence levels must be set by the applicable assurance framework.

## Usage

```bash
node scripts/phase339-governance-supplier-continuity-evidence-assurance-independent-evidence-sampling-validation-attestation-audit.mjs --input samples.json
node scripts/phase339-governance-supplier-continuity-evidence-assurance-independent-evidence-sampling-validation-attestation-audit.mjs --input samples.json --output phase339-report.json
node scripts/phase339-governance-supplier-continuity-evidence-assurance-independent-evidence-sampling-validation-attestation-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED, and `2` for invocation errors. The exported `evaluate(input, nowValue)` supports deterministic evaluation.
