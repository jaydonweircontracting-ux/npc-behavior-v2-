# Phase 403 — Treatment Outcome Validation and Residual Risk Reassessment

## Purpose
A deterministic, read-only audit of treatment outcome validation, residual-risk reassessment, and reopening governance. It evaluates supplied register metadata and does not execute operational workflows.

## Input schema
A UTF-8 JSON object may contain:
- `treatments`: `id`, `controlId`, `owner`, `status`, optional `reopenRequired`, `reopenReason`.
- `validations`: `id`, `treatmentId`, `completedAt`, `validator`, `method`, `evidenceRef`, `outcome` (`PASS`, `PARTIAL`, `FAIL`), optional `independent`.
- `reassessments`: `id`, `treatmentId`, `assessedAt`, `assessor`, `evidenceRef`, non-negative numeric `beforeScore` and `afterScore`; optional `accepted`, `acceptanceOwner`, `acceptanceExpiresAt`.
- `findings`: optional `id`, `treatmentId`, `reopenRequired`, `reopenReason`.

Dates should be ISO-8601. Risk scores are compared as supplied; no universal scale is assumed.

## Checks
1. Missing/duplicate record IDs and unknown treatment references.
2. Treatment owner, status and control linkage.
3. Validation date, validator, method, evidence reference and allowed outcome.
4. Completed treatments lacking a completed validation.
5. Latest partial/failed outcome and asserted validator-independence conflict.
6. Residual-risk assessor, date, evidence, numeric scores and before/after direction.
7. Reassessment chronology relative to outcome validation.
8. Incomplete/expired residual-risk acceptance.
9. Reopening trigger status and rationale; finding-to-treatment linkage.

## Report and exit codes
Output fields: `schemaVersion`, `phase`, `audit`, `readOnly`, `mutated`, `evaluatedAt`, `status`, `issues`, `summary`.
- `PASS`: no metadata issues found.
- `REVIEW`: review-level issues exist.
- `BLOCKED`: blocker-level issues exist.
- Exit `0`: PASS; `1`: REVIEW; `2`: BLOCKED or invalid invocation.

## Usage
```sh
node scripts/phase403-governance-supplier-continuity-evidence-assurance-treatment-outcome-validation-and-residual-risk-reassessment-audit.mjs --input register.json
node scripts/phase403-governance-supplier-continuity-evidence-assurance-treatment-outcome-validation-and-residual-risk-reassessment-audit.mjs --input register.json --output report.json
node scripts/phase403-governance-supplier-continuity-evidence-assurance-treatment-outcome-validation-and-residual-risk-reassessment-audit.mjs --self-test
```

## Limitations
Evidence references do not prove evidence existence, authenticity or sufficiency. Different assessor names and an independence flag do not establish organizational independence. Score comparisons are not calibrated risk modelling. The script does not approve acceptance, reopen records, validate controls in operation, or prove treatment effectiveness. The exported `evaluate` accepts an injected clock; CLI evaluation uses a fixed default for reproducibility.
