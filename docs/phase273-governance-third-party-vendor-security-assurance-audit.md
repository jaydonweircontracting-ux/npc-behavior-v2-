# Phase273 — Governance Third-Party and Vendor Security Assurance Audit

## Purpose

Read-only assessment of a supplied vendor-risk register, including ownership, service/data scope, risk-assessment freshness, contractual review, security attestations, data-processing terms, subprocessors, vendor access review, termination evidence, critical-vendor exit planning, and exception expiry.

The audit does not contact vendors, inspect contracts, validate attestations externally, or change access/data.

## Run

```sh
node scripts/phase273-governance-third-party-vendor-security-assurance-audit.mjs --self-test
node scripts/phase273-governance-third-party-vendor-security-assurance-audit.mjs --input <register.json>
node scripts/phase273-governance-third-party-vendor-security-assurance-audit.mjs --input <register.json> --output <report.json>
```

Paths must remain within the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage/path/parse error.

## Register structure

Root field `vendors[]` supports:
- `id`, `owner`, `serviceDescription`, `dataClassification`, `criticality`
- `businessImpactAssessmentRef` for critical vendors
- `assessedAt`, optional `assessmentCadenceDays` (defaults to 365)
- `contractReviewedAt`
- `handlesSensitiveData`, `securityAttestationRef`, `securityAttestationAt`, `dpaRef`
- `usesSubprocessors`, `subprocessors[]`
- `dataAccess`, `accessReviewRef`
- `status`, `retainsData`, `deletionEvidenceRef`
- `exitPlanRef` for critical vendors
- optional `exception` object with `approver` and `expiresAt`

Evidence references are identifiers only; referenced materials are not fetched or authenticated.

## Checks and limitations

The audit identifies missing/duplicate vendor records, absent ownership or service/data scope, missing critical-vendor impact assessments, overdue risk reviews, absent contract review, incomplete sensitive-data attestations or DPA references, undeclared subprocessors, missing vendor access review, retained data after termination, missing deletion/return evidence, absent critical-vendor exit plans, and invalid/expired exceptions.

Any critical or high finding produces BLOCKED. PASS means only that supplied records passed these checks; it is not a certification of vendor security, contractual enforceability, or actual data deletion.

Output contains `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation time, counts, and stable issue codes. The self-test includes clean and negative fixtures and must be executed separately before claiming test success.
