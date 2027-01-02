# Phase 343 — Management Review, Escalation Decisions, and Risk Acceptance Audit

## Purpose
Review the governance trail for supplier-continuity management reviews, escalation decisions, and formal acceptance of residual risk.

## Input
JSON object with three arrays:
- `managementReviews`: reviewId, reviewDate, chair, attendees, scope, evidencePackRef, outcome, minutesRef, actionsRequired, actionIds, status, approvalRef.
- `escalations`: escalationId, sourceRecordId, reason, status, decision, decisionMaker, decidedAt, decisionEvidenceRef, dueAt, closureEvidenceRef.
- `riskAcceptances`: acceptanceId, riskId, supplierId, riskOwner, residualRiskRating, rationale, authority, approvalRef, acceptedAt, expiresAt, nextReviewAt, status, conditionsMet, revocationRef.

## Checks
1. Review identity, date, chair, attendees, scope, evidence pack, minutes and approval trail.
2. Required management actions linked to review records.
3. Escalation source, reason, valid lifecycle status, accountable decision-maker, decision date and decision evidence.
4. Overdue open escalations and closure evidence.
5. Residual-risk acceptance scope, rationale, risk owner, authority and approval reference.
6. Acceptance date ordering, mandatory expiry, next review date, expired acceptance and overdue review.
7. Breached acceptance conditions and revocation evidence.

## Status
- `PASS`: no issues detected in supplied records.
- `REVIEW`: governance metadata or follow-through needs review.
- `BLOCKED`: unsupported approval, expired acceptance, invalid acceptance dates, or breached active acceptance conditions are detected.

## Limitations
This read-only audit checks register completeness and internal consistency. It does not determine whether an authority is substantively appropriate, validate signatures or source evidence, assess risk appetite, or approve/renew/revoke an acceptance. Organizations must supply their own delegated-authority and risk-rating rules.

## Usage

```bash
node scripts/phase343-governance-supplier-continuity-evidence-assurance-management-review-escalation-decisions-risk-acceptance-audit.mjs --input register.json
node scripts/phase343-governance-supplier-continuity-evidence-assurance-management-review-escalation-decisions-risk-acceptance-audit.mjs --input register.json --output phase343-report.json
node scripts/phase343-governance-supplier-continuity-evidence-assurance-management-review-escalation-decisions-risk-acceptance-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED, `2` for invocation errors. The exported `evaluate(input, nowValue)` supports deterministic evaluation.
