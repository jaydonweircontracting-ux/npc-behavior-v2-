# Phase 326 — Supplier Continuity Evidence Assurance: Residual Risk Acceptance and Closure Audit

## Purpose
Provide a deterministic, read-only review of residual-risk dispositions, time-bounded risk acceptance, compensating controls, and formal closure evidence after supplier continuity assurance activity.

## Files
- Script: `scripts/phase326-governance-supplier-continuity-evidence-assurance-residual-risk-acceptance-and-closure-audit.mjs`
- Input: JSON register supplied with `--input`
- Optional report: `--output`

## Input contract
The root object may contain:
- `residualRisks[]`: `id`, `description`, `sourceFindingId`, `owner`, `inherentRating`, `residualRating`, `disposition` (accepted | mitigating | closed), `acceptance{}`, `compensatingControlIds[]`, `closureId`.
- `acceptance`: `decisionMaker`, `authorityBasis`, `rationale`, `decisionDate`, `expiresOn`, and, for high/critical residual ratings, `executiveApprovalRef`.
- `compensatingControls[]`: `id`, `owner`, `effectivenessEvidence`, `status` (active | retired).
- `closures[]`: `id`, `riskId`, `closureOwner`, `verificationEvidence`, `approvedBy`, `approvalDate`, `status` (approved | pending).

All date values should be ISO-8601 dates or timestamps. References are identifiers in the supplied register; the audit does not fetch external evidence.

## Checks
1. Stable and unique risk, control, and closure identifiers.
2. Risk ownership, source-finding traceability, and rating completeness.
3. Explicit risk disposition and time-bounded acceptance authority, rationale, decision date, and expiry.
4. Senior approval reference for high/critical accepted residual risk.
5. Compensating-control ownership, effectiveness evidence, lifecycle status, and referential integrity.
6. Closure ownership, verification evidence, approval metadata, and risk linkage.
7. Closed risks must have a matching approved closure record.

## Run
```sh
node scripts/phase326-governance-supplier-continuity-evidence-assurance-residual-risk-acceptance-and-closure-audit.mjs --input residual-risk-register.json
node scripts/phase326-governance-supplier-continuity-evidence-assurance-residual-risk-acceptance-and-closure-audit.mjs --input residual-risk-register.json --output phase326-report.json
node scripts/phase326-governance-supplier-continuity-evidence-assurance-residual-risk-acceptance-and-closure-audit.mjs --self-test
```

## Exit codes
- `0`: PASS
- `1`: REVIEW (non-blocking issues)
- `2`: BLOCKED or input/usage failure

## Assurance boundary
This is a structural evidence audit, not a determination that a risk is acceptable, that an approver has legal authority, or that referenced evidence is genuine or effective. Human governance owners must validate authority, context, and source evidence. The script is read-only with respect to the input register; `--output` writes only the requested report file.

## Execution record
Created as a scripts/docs-only repository change. Runtime self-test, sample-register test, Muse review, GitHub Actions, Pages deployment, and live application verification are NOT RUN unless separately evidenced.
