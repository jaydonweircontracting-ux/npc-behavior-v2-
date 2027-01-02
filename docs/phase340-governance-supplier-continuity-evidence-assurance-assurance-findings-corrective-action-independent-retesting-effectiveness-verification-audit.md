# Phase 340 — Assurance Findings, Corrective Action, Independent Retesting, and Effectiveness Verification Audit

## Purpose
Assess whether supplier assurance findings are defined, assigned, corrected, independently retested, and verified effective before closure.

## Input
JSON object with a `findings` array and optional `policy.retestMaxAgeDays` (default 365). Records may include `findingId`, `supplierId`, `assuranceReviewId`, `severity`, `description`, `controlReference`, `requiresCorrection`, `actionPlanId`, `actionOwner`, `targetDate`, `actionStatus`, `implementationEvidenceId`, `independentRetestStatus`, `retester`, `retestEvidenceId`, `retestedAt`, `effectivenessRequired`, `effectivenessMeasure`, `effectivenessVerified`, `effectivenessEvidenceId`, `effectivenessVerifier`, `status`, and `closureApprovalId`.

## Checks
1. Unique finding identity, supplier/review traceability, severity, description, and control reference.
2. Corrective action plan, owner, target date, implementation evidence, and action status.
3. Independent retester distinct from the action owner.
4. Passing retest evidence and retest date freshness.
5. Effectiveness measure, verification, evidence, and verifier.
6. Prohibition on closing severe findings without corrective action.
7. Consistency between finding closure, action closure, passing retest, and closure approval.

## Status and limitations
- `PASS`: no issues detected in supplied records.
- `REVIEW`: incomplete plans, dates, or effectiveness evidence require assessment.
- `BLOCKED`: severe findings lack correction, closed actions lack implementation evidence or passing independent retest, or closure states conflict.

Read-only evidence audit. It does not implement corrective actions, independently authenticate evidence, or establish that a control is effective in operation. Organizational severity, retest independence, and closure criteria remain governed by the applicable assurance framework.

## Usage

```bash
node scripts/phase340-governance-supplier-continuity-evidence-assurance-assurance-findings-corrective-action-independent-retesting-effectiveness-verification-audit.mjs --input findings.json
node scripts/phase340-governance-supplier-continuity-evidence-assurance-assurance-findings-corrective-action-independent-retesting-effectiveness-verification-audit.mjs --input findings.json --output phase340-report.json
node scripts/phase340-governance-supplier-continuity-evidence-assurance-assurance-findings-corrective-action-independent-retesting-effectiveness-verification-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED, and `2` for invocation errors. The exported `evaluate(input, nowValue)` supports deterministic evaluation.
