# Phase 298 — Supplier Incident Readiness, Recovery Objectives and Business Continuity Evidence Audit

## Purpose
Read-only review of supplier recovery objectives, contractual commitments, continuity arrangements, and demonstrated recovery-test evidence. It identifies missing evidence and objective mismatches; it does not certify recoverability.

## Input
JSON register with a `suppliers` array. Each supplier record may contain:
- `id`, `serviceCriticality`
- `recoveryObjectives`: non-negative `rtoHours`, `rpoHours`, `approvalReference`
- `contractualCommitments`: `rtoHours`, `rpoHours`
- `continuityPlan`: `planReference`, `owner`, `lastReviewedAt`, `activationCriteria`, `communicationsPlan`, `manualWorkaround`
- `continuityEvidence`: evidence objects with `uri` or `reference`
- `recoveryTests`: `testedAt`, `scope`, `result`, `actualRtoHours`, `actualRpoHours`, `evidence`, optional `remediationReference`

## Audit checks
1. Supplier identity uniqueness and criticality recording.
2. Approved RTO/RPO objectives and contractual recovery commitments.
3. Potential mismatch where business recovery objectives are weaker than contractual commitments.
4. Continuity-plan ownership, review date, activation criteria, communications, workaround, and evidence references.
5. Recovery-test dates, scope, results, measured RTO/RPO, and traceable evidence.
6. Objective breaches and remediation linkage for failed tests.

Missing required numeric objectives or invalid identity/date evidence can produce BLOCKED. Missing supporting records and target breaches produce REVIEW. Thresholds are evaluated against the values supplied in the register; the audit does not infer contractual terms.

## Usage
```sh
node scripts/phase298-governance-supplier-incident-readiness-recovery-objectives-business-continuity-evidence-audit.mjs --self-test
node scripts/phase298-governance-supplier-incident-readiness-recovery-objectives-business-continuity-evidence-audit.mjs --input ./supplier-continuity-register.json
node scripts/phase298-governance-supplier-incident-readiness-recovery-objectives-business-continuity-evidence-audit.mjs --input ./supplier-continuity-register.json --output ./phase298-report.json
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED

## Assurance boundary
Local structural and arithmetic checks only. No external verification, contract interpretation, technical restore, failover, or authenticity validation is performed. A PASS is limited to completeness and consistency of supplied fields and must not be represented as proof that recovery objectives can be achieved.
