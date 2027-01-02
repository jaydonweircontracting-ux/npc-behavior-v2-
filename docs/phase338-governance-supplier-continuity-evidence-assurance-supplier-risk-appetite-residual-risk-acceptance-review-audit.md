# Phase 338 — Supplier Risk Appetite, Residual Risk, and Acceptance Review Audit

## Purpose
Evaluate supplier residual-risk assessments against defined appetite limits and verify that above-appetite risk has explicit, time-bound, authorized acceptance or an active treatment path.

## Input
JSON object with an `assessments` array and optional `policy.acceptanceMaxAgeDays` (default 365). Records include `assessmentId`, `supplierId`, `riskCategory`, `riskOwner`, `inherentRiskScore`, `residualRiskScore`, `appetiteLimit`, `acceptanceStatus`, `acceptanceId`, `acceptedBy`, `approvalAuthority`, `acceptanceRationale`, `acceptedAt`, `acceptanceExpiresAt`, `reviewCadence`, `treatmentPlanStatus`, `controlEvidenceId`, and `lastReviewedAt`.

## Checks
1. Unique IDs, supplier linkage, risk classification, and ownership.
2. Inherent/residual score presence and consistency.
3. Appetite limits and identification of residual risk above appetite.
4. Explicit acceptance record and authority for above-appetite risk.
5. Acceptance rationale, approver, approval authority, date, expiry, and review cadence.
6. Expired acceptance and missing review evidence.
7. Treatment path where acceptance is rejected.
8. Control evidence linkage and assessment freshness.

## Status and limitations
- `PASS`: no issues detected in supplied records.
- `REVIEW`: incomplete rationale, scoring anomalies, or review gaps need assessment.
- `BLOCKED`: above-appetite risk is unaccepted, acceptance is invalid/expired, or rejected risk has no treatment path.

This is a read-only evidence audit. It does not set organizational appetite, validate scoring methodology, establish delegated authority, or approve risk acceptance. Align score scales and approval rules with the governing risk framework.

## Usage

```bash
node scripts/phase338-governance-supplier-continuity-evidence-assurance-supplier-risk-appetite-residual-risk-acceptance-review-audit.mjs --input assessments.json
node scripts/phase338-governance-supplier-continuity-evidence-assurance-supplier-risk-appetite-residual-risk-acceptance-review-audit.mjs --input assessments.json --output phase338-report.json
node scripts/phase338-governance-supplier-continuity-evidence-assurance-supplier-risk-appetite-residual-risk-acceptance-review-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED, and `2` for invocation errors. The exported `evaluate(input, nowValue)` supports deterministic evaluation.
