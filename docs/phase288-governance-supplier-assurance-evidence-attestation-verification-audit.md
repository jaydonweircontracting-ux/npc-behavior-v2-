# Phase288 — Governance Supplier Assurance Evidence, Attestation Validity and Independent Verification Audit

## Purpose
Read-only review of supplier assurance evidence inventories, validity, authenticity, scope coverage, reviewer independence, and verification status.

## Input
JSON object with an `evidence` array. Required fields per record: `id`, `supplier`, `serviceScope`, `evidenceType`, `issuer`, `issuedAt`, `validUntil`, `reviewer`, `independence`, `verified`, and `sourceReference`. Optional fields: `scopeMatch`, `authenticity`, `compensatingControlRequired`, and `compensatingControl`.

## Checks
- Required evidence metadata and unique IDs.
- Parseable issue/expiry dates and valid date ordering.
- Expired assurance evidence.
- Independent verification and reviewer independence.
- Evidence scope alignment with contracted services.
- Authenticity status and compensating controls for gaps.

## Usage
```sh
node scripts/phase288-governance-supplier-assurance-evidence-attestation-verification-audit.mjs --input supplier-evidence.json
node scripts/phase288-governance-supplier-assurance-evidence-attestation-verification-audit.mjs --input supplier-evidence.json --output evidence-audit.json
node scripts/phase288-governance-supplier-assurance-evidence-attestation-verification-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation/input errors.

## Assurance boundary
The script evaluates supplied metadata only. It does not retrieve referenced evidence, authenticate issuer signatures, determine auditor independence, interpret assurance standards, or verify service scope against contracts. Those require independent source review.
