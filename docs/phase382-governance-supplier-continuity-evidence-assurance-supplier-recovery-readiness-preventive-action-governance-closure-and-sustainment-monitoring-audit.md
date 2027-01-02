# Phase 382 — Preventive Action Governance Closure and Sustainment Monitoring

## Purpose

Provide a deterministic, read-only audit of whether preventive actions have a documented closure decision and a credible sustainment-monitoring framework. This phase follows root-cause and preventive-action effectiveness review; it focuses on governance after an action is declared complete.

## Files

- `scripts/phase382-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-preventive-action-governance-closure-and-sustainment-monitoring-audit.mjs`

## Input

A UTF-8 JSON object may contain:

- `actions[]`: `id`, `rootCauseId`, `owner`, `closedAt`, `closureApprovedBy`, `closureApprovedAt`, `closureEvidenceRef`, `residualRiskDecision`, `riskAcceptedBy`, `riskAcceptanceExpiresAt`, `monitoringCadenceDays`, `sustainmentStartAt`, `monitoringReviewIds[]`, `reopenTriggerDefined`, and `retentionPolicyRef`.
- `monitoringReviews[]`: `id`, `actionId`, `reviewedAt`, `reviewer`, `controlTestEvidenceRef`, `effectiveness` (`effective`, `ineffective`, or `inconclusive`), `reopened`, and `replacementActionId`.
- `residualRisks[]`: `id`, `owner`, `nextReviewAt`, `status`, and `decisionRef`.

All date values must be parseable date strings. Missing arrays are treated as empty arrays. The audit clock is injectable through the exported `evaluate(input, nowValue)` function for reproducibility.

## Checks

1. Stable and unique preventive-action identifiers.
2. Root-cause linkage, named sustainment owner, and closure date.
3. Closure approval authority, timestamp, and evidence reference.
4. Residual-risk disposition and controls on accepted-risk expiry.
5. Positive monitoring cadence and overdue first-review detection.
6. Explicit reopening triggers and evidence-retention policy references.
7. Monitoring-review identity, linkage, reviewer, date, and control-test evidence.
8. Effectiveness classification and corrective response to ineffective reviews.
9. Residual-risk ownership, review dates, and overdue open-risk escalation.

## Status and exit codes

- `PASS`: no metadata issues identified (exit 0).
- `REVIEW`: non-blocking metadata gaps exist (exit 1).
- `BLOCKED`: one or more blocker conditions exist (exit 2).

## Usage

```sh
node scripts/phase382-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-preventive-action-governance-closure-and-sustainment-monitoring-audit.mjs --input register.json
node scripts/phase382-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-preventive-action-governance-closure-and-sustainment-monitoring-audit.mjs --input register.json --output report.json
node scripts/phase382-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-preventive-action-governance-closure-and-sustainment-monitoring-audit.mjs --self-test
```

## Limitations

This is a register-metadata audit. It does not authenticate evidence references, inspect underlying documents, verify the identity or authority of approvers, execute operational controls, establish causal effectiveness, or prove that monitoring is occurring. A `PASS` means only that the supplied metadata passed these checks. Evidence sampling and independent assurance remain necessary.
