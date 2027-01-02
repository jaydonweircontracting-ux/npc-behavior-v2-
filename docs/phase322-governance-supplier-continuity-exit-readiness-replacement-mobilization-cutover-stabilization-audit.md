# Phase 322 — Supplier Continuity Exit Readiness, Replacement Mobilization, Cutover Acceptance and Post-Transition Stabilization Audit

## Purpose
Provide a deterministic, read-only assessment of whether a supplier transition has a traceable exit-readiness decision, replacement mobilization plan, controlled cutover, accepted transfer of operational responsibilities, and documented stabilization exit.

## Files
- Script: `scripts/phase322-governance-supplier-continuity-exit-readiness-replacement-mobilization-cutover-stabilization-audit.mjs`
- Input: JSON evidence register.
- Output: JSON assessment; no input or repository files are modified.

## Input schema
Top-level object:
- `transition`: transition record.
  - `id`, `owner`: stable identifier and accountable owner.
  - `exitReadinessCriteria[]`: `description`, `owner`, `status` (must be `met`), `signoff` (boolean), `evidenceId`.
  - `replacementMilestones[]`: `name`, `owner`, `dueDate` (parseable date), `status` (complete for closure), `evidenceId`.
  - `cutoverPlan`: `owner`, `windowStart`, `windowEnd`, `rollbackTested`, `rollbackOwner`, `evidenceId`.
  - `transfers[]`: `type` (data, records, credentials, assets, access), `owner`, `status`, `completedAt`, `evidenceId`. Access must be revoked or explicitly not applicable.
  - `operationalValidations[]`: `serviceOrControl`, `owner`, `result` (pass), `evidenceId`.
  - `openItemHandoffs[]`: `itemId`, `receivingOwner`, `dueDate`, `status`, `acceptedByReceiver`, `evidenceId`.
  - `stabilization`: `owner`, `startDate`, `endDate`, `thresholds`, `issueOwner`, `exitApproved`, `evidenceId`.
  - `residualRiskAccepted`: boolean.
- `evidence[]`: `id`, `uri` or `reference`, `verified` (boolean).

Every evidenceId must resolve to a unique evidence id. A verified flag is assessed separately from the existence of the reference.

## Checks
1. Transition identity and accountable ownership.
2. Defined exit criteria, completion state, supporting evidence and signoff.
3. Replacement supplier mobilization ownership, due dates, completion and overdue status.
4. Cutover ownership/window, tested rollback, rollback accountability and evidence.
5. Presence and closure of data, records, credentials, assets and access transfer/revocation categories.
6. Operational validation pass results and evidence.
7. Open incident/obligation handoffs with receiving-owner acceptance.
8. Stabilization ownership, valid monitoring window, thresholds, issue ownership and exit approval.
9. Explicit disposition/acceptance of residual risks.
10. Evidence identifier uniqueness, resolvability, retrievability reference and verification state.

## Usage
```sh
node scripts/phase322-governance-supplier-continuity-exit-readiness-replacement-mobilization-cutover-stabilization-audit.mjs --input transition-register.json
node scripts/phase322-governance-supplier-continuity-exit-readiness-replacement-mobilization-cutover-stabilization-audit.mjs --input transition-register.json --output transition-audit.json
node scripts/phase322-governance-supplier-continuity-exit-readiness-replacement-mobilization-cutover-stabilization-audit.mjs --self-test
```

## Result and exit codes
- `PASS`: no findings.
- `REVIEW`: non-blocking evidence-quality findings only.
- `BLOCKED`: one or more blocking readiness, transfer, acceptance, or evidence-link findings.
- Exit code 0: PASS; 1: REVIEW or self-test failure; 2: BLOCKED or execution/input error.

## Assurance boundary
This script evaluates supplied records only. It does not contact suppliers, validate external documents or signatures, revoke credentials, execute a cutover, test rollback, establish legal compliance, or prove that source evidence is authentic. The `verified` field is a register assertion, not independent verification. Run operational tests and obtain accountable human approval outside this script.
