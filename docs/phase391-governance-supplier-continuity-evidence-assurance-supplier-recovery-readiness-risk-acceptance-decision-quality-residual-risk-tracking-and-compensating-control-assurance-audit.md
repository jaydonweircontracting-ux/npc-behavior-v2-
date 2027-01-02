# Phase 391 — Risk Acceptance Decision Quality, Residual Risk Tracking, and Compensating Control Assurance

## Purpose
Screen risk-acceptance metadata for decision quality, residual-risk traceability, and compensating-control assurance. The audit is deterministic and read-only. It does not make risk decisions or establish that evidence is genuine or effective.

## Input contract
Provide a JSON object containing `riskAcceptances`, an array of records. Each accepted record can contain:

- `id`, `status`, and `inherentRisk.rating`.
- `decision`: `rationale`, `alternativesConsidered`, `businessJustification`, `decisionOwner`, `decisionAt`, `approvalRef`, and optional numeric `approvalLimit` / `requestedExposure`.
- `residualRisk`: `rating`, `description`, `lastAssessedAt`.
- `compensatingControls`: array of controls with `id`, `owner`, `description`, `evidenceRef`, `testCadence`, `lastTestedAt`, `effectiveness`, `effectivenessEvidenceRef`, and optional `exceptionOpen`.
- Risk monitoring: `riskTrend`, `reassessmentRequired`, `reassessmentOwner`.

Dates must be parseable by JavaScript Date. Ratings recognized for relative comparison are low, medium, high, and critical.

## Audit checks
1. Decision rationale, alternatives, business justification, decision owner, timestamp, and approval reference.
2. Recorded delegated approval limit against requested exposure.
3. Residual-risk rating, description, assessment date, and age.
4. Presence and identity of compensating controls, accountable owners, evidence references, and test cadence.
5. Control test freshness (180-day screening threshold), recorded effectiveness, effectiveness evidence, and open exceptions.
6. Increasing risk trends without a reassessment flag and reassessment ownership gaps.

## Result semantics
- `PASS`: no metadata issues detected.
- `REVIEW`: one or more governance gaps require human assessment.
- `BLOCKED`: a blocking issue exists, including missing residual-risk definition, absent controls, stale control tests, open exceptions, or approval-limit breach.

CLI exit codes: 0 = PASS, 1 = REVIEW, 2 = BLOCKED.

## Usage
```sh
node scripts/phase391-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-risk-acceptance-decision-quality-residual-risk-tracking-and-compensating-control-assurance-audit.mjs --input risk-acceptances.json
node scripts/phase391-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-risk-acceptance-decision-quality-residual-risk-tracking-and-compensating-control-assurance-audit.mjs --input risk-acceptances.json --output phase391-report.json
node scripts/phase391-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-risk-acceptance-decision-quality-residual-risk-tracking-and-compensating-control-assurance-audit.mjs --self-test
```

Set `AUDIT_NOW` to an explicit ISO-8601 timestamp to control the evaluation clock. The default is fixed for reproducible runs.

## Limitations
- The script never writes to the input register; only an explicitly requested report file is written.
- It evaluates supplied metadata, not underlying documents, control operation, or actual risk exposure.
- Evidence references and effectiveness labels are assertions, not independent validation.
- The 180-day test-age threshold is a screening convention and should be calibrated to control criticality and approved policy.
- Risk ratings are compared only when they use the recognized four-level scale.
- A PASS is not approval to accept risk; accountable owners and authorized governance bodies retain that decision.
