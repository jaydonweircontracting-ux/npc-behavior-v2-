# Phase 336 — Post-Exit Review, Lessons Learned, Control Remediation, and Closure Audit

## Purpose

Check that completed supplier exits receive an evidenced outcome review, lessons are captured, findings are remediated and validated, control changes are tracked, and closure is approved.

## Input

JSON object with a `reviews` array and optional `policy.reviewMaxAgeDays` (default 365). Each review may include:

- `reviewId`, `supplierId`, `exitPlanId`, and `exitCompleted`
- `outcomeAssessmentEvidenceId` and `lessonsLearnedId`
- `findings`: array of `findingId`, `requiresRemediation`, `remediationId`, `remediationStatus`, and `validationEvidenceId`
- `controlUpdatesRequired` and `controlUpdateEvidenceId`
- `managementAcceptanceRequired` and `managementAccepted`
- `owner`, `reviewedAt`, `status`, and `closureApproved`

## Checks

1. Unique review identifiers and traceability to supplier and exit plan.
2. Confirmed exit completion and evidenced outcome assessment.
3. Lessons-learned record and structured findings.
4. Remediation linkage for required actions, closure status, and independent validation evidence.
5. Evidence of required control updates and management acceptance.
6. Accountable owner and review-date freshness.
7. Explicit closure approval where a review is marked closed.

## Status and limitations

- `PASS`: no issues found in the supplied records.
- `REVIEW`: incomplete, stale, or unresolved assurance items need assessment.
- `BLOCKED`: structural remediation/closure blockers exist.

This is a read-only evidence audit. It does not verify source evidence independently, execute remediation, approve closure, or establish that lessons have been effectively embedded.

## Usage

```bash
node scripts/phase336-governance-supplier-continuity-evidence-assurance-post-exit-review-lessons-learned-control-remediation-closure-audit.mjs --input reviews.json
node scripts/phase336-governance-supplier-continuity-evidence-assurance-post-exit-review-lessons-learned-control-remediation-closure-audit.mjs --input reviews.json --output phase336-report.json
node scripts/phase336-governance-supplier-continuity-evidence-assurance-post-exit-review-lessons-learned-control-remediation-closure-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED, and `2` for invocation errors. The exported `evaluate(input, nowValue)` supports deterministic evaluation.
