# Phase 360 — Supplier Governance Review and Performance Escalation Audit

## Purpose

Audit supplier governance and escalation register metadata for review accountability, recurring underperformance, management decisions, risk acceptance, and supplier remediation commitments. The script is read-only and deterministic for a supplied evaluation date.

## Input contract

The JSON input may contain:

- `suppliers[]`: `id`, `governanceOwner`, `criticality`, `reviewCadence`.
- `governanceReviews[]`: `id`, `supplierId`, `heldAt`, `chair`, `attendeesRef`, `performanceSummary`, `minutesRef`, `underperformanceIdentified`, optional `escalationId`.
- `escalations[]`: `id`, `supplierId`, `trigger`, `owner`, `raisedAt`, `severity`, `status`, optional `managementDecisionId`, `responseDueAt`.
- `managementDecisions[]`: `id`, `escalationId`, `decisionMaker`, `decidedAt`, `outcome`, `rationale`, `evidenceRef`, optional `riskAccepted`, `riskAcceptanceId`.
- `riskAcceptances[]`: `id`, `riskOwner`, `approver`, `scope`, `acceptedAt`, `expiresAt`, `reviewDate`, `status`.
- `remediationCommitments[]`: `supplierId`, `owner`, `commitment`, `dueAt`, `status`, optional `verificationRef`.

## Checks

1. Supplier governance owner and review cadence for critical suppliers.
2. Governance-review identity, supplier linkage, dates, attendance/minutes references, and documented performance summary.
3. Mandatory escalation linkage when a review records underperformance.
4. Escalation ownership, trigger, severity, response deadline, and management-decision linkage.
5. Management-decision rationale, evidence reference, and valid escalation relationship.
6. Risk-acceptance approval, expiry, review date, and decision linkage.
7. Supplier remediation ownership, due dates, overdue state, and closure verification.

## Status and exit codes

- `PASS`: no metadata issues found; exit 0.
- `REVIEW`: review-level gaps found without blockers; exit 1.
- `BLOCKED`: one or more blocking issues; exit 2.
- Invalid invocation or unreadable JSON; exit 2.

## Usage

```sh
node scripts/phase360-governance-supplier-continuity-evidence-assurance-supplier-governance-review-and-performance-escalation-audit.mjs --input supplier-governance.json
node scripts/phase360-governance-supplier-continuity-evidence-assurance-supplier-governance-review-and-performance-escalation-audit.mjs --input supplier-governance.json --output audit-report.json
node scripts/phase360-governance-supplier-continuity-evidence-assurance-supplier-governance-review-and-performance-escalation-audit.mjs --self-test
```

## Limitations

The audit checks only supplied register metadata. It does not verify that meetings occurred, validate the truth or completeness of performance summaries, interpret supplier contracts, confirm decision authority, contact suppliers, establish legal enforceability, or prove remediation effectiveness. Evidence-reference strings are not evidence validation. Independently inspect source records and operational outcomes before relying on a result.
