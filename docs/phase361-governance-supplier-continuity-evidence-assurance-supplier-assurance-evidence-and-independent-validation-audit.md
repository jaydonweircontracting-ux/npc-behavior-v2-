# Phase 361 — Supplier Assurance Evidence and Independent Validation

## Purpose
Perform a deterministic, read-only metadata audit of supplier assurance reports and the independent validation recorded for them. The audit checks report provenance references, supplier linkage, coverage periods, issue and validation dates, reviewer credentials and independence declarations, control mappings, freshness, exceptions, qualifications, and remediation findings.

## Input
A JSON object may contain:
- `suppliers[]`: `id`, `name`, `criticality`, `owner`.
- `controls[]`: stable `id` values used by assurance mappings.
- `assuranceReports[]`: `id`, `supplierId`, `reportReference`, `evidenceOwner`, `issuer`, `reportType`, `coverageStart`, `coverageEnd`, `issuedAt`, `validatedAt`, `independentValidation`, `reviewer`, `reviewerQualifications`, optional conflict flags, `controlIds[]`, optional `maxAgeDays`, exception/qualification fields, and `findingIds[]`.
- `findings[]`: `id`, `reportId`, `owner`, `dueAt`, `status`, `closureEvidence`, `riskOwner`, `acceptanceExpiresAt`.

Dates should be ISO-8601 strings. Default report freshness is 365 days unless `maxAgeDays` is supplied.

## Checks
1. Stable and unique report/finding identifiers; supplier references resolve.
2. Supplier ownership and criticality metadata are present.
3. Evidence reference, custodian, issuer, report type, coverage period and issue date are recorded.
4. Coverage intervals are ordered and do not extend beyond the evaluation date.
5. Independent validation is explicitly declared, dated, and attributed to a reviewer with qualifications.
6. Declared supplier/report-author conflicts are blockers.
7. Control mappings resolve against the supplied control register.
8. Report age is within the configured freshness limit.
9. Exceptions and qualified opinions have explanatory text and linked findings.
10. Findings have owners and due dates; overdue open findings are blockers; closure and acceptance records have supporting metadata.

## Usage
```sh
node scripts/phase361-governance-supplier-continuity-evidence-assurance-supplier-assurance-evidence-and-independent-validation-audit.mjs --self-test
node scripts/phase361-governance-supplier-continuity-evidence-assurance-supplier-assurance-evidence-and-independent-validation-audit.mjs --input supplier-assurance-register.json --output supplier-assurance-audit.json
```

## Result semantics
- `PASS`: no metadata issues detected.
- `REVIEW`: non-blocking gaps, stale records, unresolved mappings, or incomplete assurance metadata exist.
- `BLOCKED`: at least one blocker exists, including invalid identity linkage, invalid coverage interval, reviewer conflict, or overdue open finding.

CLI exit codes: 0 = PASS, 1 = REVIEW, 2 = BLOCKED. The evaluation date can be injected through the exported `evaluate(input, nowValue)` function for reproducibility.

## Limitations
This script does not open, hash, authenticate, or independently assess the referenced report files. It cannot prove that an issuer is genuine, that reviewer qualifications are valid, that a reviewer was actually independent, or that mapped controls operate effectively. Conflict checks depend on supplied declarations; absent or false metadata can conceal real conflicts. A clean result is a register-quality signal, not a supplier certification or audit opinion. Run in a controlled environment and retain source register versions with the resulting report.
