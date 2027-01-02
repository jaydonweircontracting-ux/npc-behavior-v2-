# Phase 375 — Supplier Recovery Readiness Escalation and Risk Acceptance Oversight

## Purpose

Provide a deterministic, read-only metadata audit for supplier recovery escalation policies, risk acceptance decisions, unresolved critical findings, and management oversight. This phase complements exception management and suspension controls (Phase 374), periodic revalidation (Phase 373), remediation/sign-off (Phase 372), and exercises (Phase 371).

## Input

A UTF-8 JSON object with optional arrays:

- `escalationPolicies`: `id`, `trigger`, `threshold`, `accountableOwner`, `escalationTarget`, `responseDueAt`, `reviewCadence`, `status`; closed policies should include `closureEvidenceRef`.
- `riskAcceptances`: `id`, `riskDescription`, `rationale`, `decisionMaker`, `authorityBasis`, `approvedAt`, `expiresAt`, `reviewAt`, `status`; active records should include `approvalEvidenceRef` and `decisionRecordRef`. Rejected records should include `rejectionRationale`.
- `criticalFindings`: `severity`, `status`, `owner`, `escalationPolicyId`; optional `riskAccepted` and `riskAcceptanceId`.
- `oversightReviews`: `reviewedAt`, `reviewBody`, `reviewer`, `decision`, `minutesOrRecordRef`.

Dates should be ISO-8601 strings. Escalation thresholds and authority basis are supplied as descriptive metadata; this audit does not define organizational policy or infer delegated authority.

## Checks

1. Escalation policy identifiers, required threshold/trigger/owner/target/cadence metadata, response deadlines, overdue open escalations, and closure evidence references.
2. Risk acceptance rationale, named decision-maker, authority basis, approval/expiry/review dates, chronological validity, expiry, overdue review, and supporting record references.
3. Open critical finding ownership and linkage to a known escalation policy.
4. Claims that a critical finding is risk-accepted must link to a matching active acceptance record.
5. Management oversight record completeness and date validity; flags when critical findings have no supplied oversight review.

## Results

- `PASS`: no metadata issues detected in supplied records.
- `REVIEW`: non-blocking omissions or oversight gaps exist.
- `BLOCKED`: one or more blocker conditions exist, including overdue escalation deadlines, invalid chronology, expired active acceptance, overdue risk review, or unsupported critical-risk acceptance.

The report includes `readOnly: true`, `mutated: false`, counts, issue codes, paths, and messages. Exit code is 0 for PASS/REVIEW, 1 for BLOCKED, and 2 for CLI usage errors.

## Usage

```sh
node scripts/phase375-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-escalation-and-risk-acceptance-oversight-audit.mjs --input register.json
node scripts/phase375-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-escalation-and-risk-acceptance-oversight-audit.mjs --input register.json --output report.json
node scripts/phase375-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-escalation-and-risk-acceptance-oversight-audit.mjs --self-test
```

## Limitations and assurance boundary

This tool reads supplied JSON and emits a report; it does not change files or external systems. It does not contact suppliers, authenticate users, verify signatures, inspect referenced evidence, establish whether a decision-maker truly holds delegated authority, validate the adequacy of a risk rationale, measure recovery capability, or prove that management oversight occurred. A reference string is not proof that its referenced artifact exists or is effective. A metadata PASS is not operational readiness approval. Human governance owners remain responsible for policy thresholds, escalation action, and risk decisions.
