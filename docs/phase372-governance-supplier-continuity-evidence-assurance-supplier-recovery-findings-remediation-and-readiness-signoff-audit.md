# Phase 372 — Supplier Recovery Findings Remediation and Readiness Sign-off

## Purpose

Audit supplier recovery exercise remediation and formal readiness sign-off register metadata. This read-only check looks for traceable actions, accountable owners, due dates, closure evidence, independent retest outcomes, controlled residual-risk acceptance, and authorized readiness decisions.

It does not inspect evidence contents, perform retests, validate delegated authority, or prove that recovery capability is operational.

## Input model

JSON object with `suppliers[]`. Each supplier record may contain:

- `supplierId`
- `remediationActions[]`: `actionId`, `findingId`, `owner`, `description`, `dueDate`, `status`, `closureEvidenceRef`, `requiresIndependentRetest`, and `independentRetest` (`outcome`, `evidenceRef`)
- `residualRisks[]`: `riskId`, `description`, `accepted`, `acceptedBy`, `authority`, `expiresAt`, `rationale`
- `readinessSignoff`: `approvedBy`, `authority`, `approvedAt`, `decision`, `evidencePackRef`, `conditionsOutstanding`, `independentReview`

Dates must be parseable date/timestamp strings. Evidence references are identifiers only.

## Audit checks

1. Remediation action linkage to originating findings.
2. Named action owners, descriptions, due dates, and overdue status.
3. Closure evidence references and required independent retest results.
4. Residual-risk acceptance authority, rationale, and future expiry.
5. Formal readiness decision, approver, delegated authority, timestamp, and evidence-pack reference.
6. Outstanding conditions and independent-review confirmation.

## Status and limitations

- `PASS`: no register metadata issues detected.
- `REVIEW`: completeness or assurance gaps require human review.
- `BLOCKED`: a blocker condition is present, such as overdue open actions, failed/missing required retests, expired risk acceptance, or an unauthorized/incomplete approval record.

A PASS is not operational certification. A named approver or evidence reference is not proof of authority or evidence sufficiency. Human governance owners must review source records and underlying evidence.

## Usage

```sh
node scripts/phase372-governance-supplier-continuity-evidence-assurance-supplier-recovery-findings-remediation-and-readiness-signoff-audit.mjs --input readiness-register.json
node scripts/phase372-governance-supplier-continuity-evidence-assurance-supplier-recovery-findings-remediation-and-readiness-signoff-audit.mjs --input readiness-register.json --output phase372-report.json
node scripts/phase372-governance-supplier-continuity-evidence-assurance-supplier-recovery-findings-remediation-and-readiness-signoff-audit.mjs --self-test
```

Exit codes: `0` PASS, `1` REVIEW, `2` BLOCKED or usage/input failure. Self-tests are provided but are not run automatically by the audit command.
