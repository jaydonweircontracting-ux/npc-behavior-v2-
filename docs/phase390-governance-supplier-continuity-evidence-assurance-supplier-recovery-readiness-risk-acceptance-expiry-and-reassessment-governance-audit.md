# Phase 390 — Risk Acceptance Expiry and Reassessment Governance

## Purpose
Provide a deterministic, read-only review of risk-acceptance register metadata. The audit identifies stale or expired acceptances, overdue reassessments, material exposure changes, incomplete authority records, and weak renewal trails. It does not decide whether a risk is tolerable.

## Input
JSON object with a `riskAcceptances` array. Each record may include:

- Identity and accountability: `id`, `riskId`, `status`, `owner`, `approver`, `approvalAuthority`, `approvalAuthorityValid`.
- Dates and review: `acceptedAt`, `expiresAt`, `reviewDueAt`, `lastAssessedAt`, `reviewOwner`.
- Evidence and risk: `approvalEvidenceRef`, `residualRisk`, `riskTreatmentChanged`.
- Exposure changes: `exposureChanges: [{ material, occurredAt, description }]`.
- Renewal: `renewal: { requested, evidenceRef, approved, approver, decisionAt, decisionRef }`.

Dates should be parseable ISO-8601 values. Evidence references are identifiers only; this tool does not retrieve or validate their contents.

## Checks
1. Missing/duplicate identifiers and required metadata.
2. Invalid or inconsistent acceptance, expiry, and review dates.
3. Accepted records past expiry or reassessment due date.
4. Explicit approval-authority confirmation and approval evidence reference.
5. Material exposure changes after the last assessment.
6. Upcoming expiry within 30 days and changed risk treatment.
7. Renewal evidence and decision-trail completeness.
8. Residual-risk recording and reassessment ownership.

## Status and exit codes
- `PASS`: no issues detected in supplied metadata (exit 0).
- `REVIEW`: non-blocking gaps or upcoming decisions (exit 1).
- `BLOCKED`: one or more blocking governance exceptions (exit 2).

## Usage
```sh
node scripts/phase390-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-risk-acceptance-expiry-and-reassessment-governance-audit.mjs --input risk-acceptances.json
node scripts/phase390-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-risk-acceptance-expiry-and-reassessment-governance-audit.mjs --input risk-acceptances.json --output phase390-report.json
node scripts/phase390-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-risk-acceptance-expiry-and-reassessment-governance-audit.mjs --self-test
```

## Limitations
- Read-only; no register or operational state is changed.
- Results depend on completeness and accuracy of the supplied register.
- A reference, approval flag, or attestation does not prove authority, approval, or control effectiveness.
- Materiality is supplied by the register; the audit does not independently quantify exposure.
- The fixed default evaluation date is for reproducibility; set `AUDIT_NOW` for a controlled evaluation date.
- This is a governance screening aid, not a substitute for accountable risk-owner or delegated-authority decisions.
