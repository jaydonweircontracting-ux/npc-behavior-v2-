# Phase 313 — Supplier Continuity Evidence Assurance Findings, Remediation, Validation and Closure Audit

## Purpose

Track whether assurance findings from supplier-continuity evidence reviews have accountable remediation, dated completion evidence, independent validation and explicit closure approval. This deterministic audit reads a supplied register and does not modify it.

## Script

`scripts/phase313-governance-supplier-continuity-evidence-assurance-findings-remediation-validation-closure-audit.mjs`

## Input schema

One JSON object may contain these arrays:

- `findings`: `id`, `sourcePhase`, `sourceFindingId`, `description`, `severity`, `owner`, `identifiedAt`, `status`. Supported statuses: `open`, `in_progress`, `pending_validation`, `closed`, `accepted_risk`. Accepted risk also requires `riskAcceptanceReference` and `acceptanceAuthority`.
- `remediationPlans`: `id`, `findingId`, `owner`, `action`, `dueAt`, `status`. Completed plans require `completedAt` and `completionEvidenceReference`.
- `validations`: `id`, `findingId`, `remediationPlanId`, `validator`, `validatedAt`, `method`, `result`, `evidenceReference`. Results: `pass`, `fail`, `conditional`.
- `closureApprovals`: `id`, `findingId`, `validationId`, `approver`, `approvedAt`, `decision`, `rationale`.
- `evidenceReferences`: `id`, `findingId`, `uriOrLocator`, `description`, `recordedBy`, `recordedAt`.

Timestamps must be parseable date/time values. IDs must be unique within each register. The evaluator accepts an explicit current-time value for deterministic overdue checks.

## Checks

1. Finding provenance, description, severity, owner, date and supported lifecycle status.
2. Remediation linkage for unresolved findings, ownership, action, due date, overdue state and completion evidence.
3. Validation-to-finding and validation-to-plan references, required test details and independent validator separation from the remediation owner.
4. Failed validation must not leave a finding marked closed or pending validation.
5. Closure approval linkage, decision rationale, approver and timestamp; closure requires a passing validation and explicit approval.
6. Accepted-risk authority and evidence references.
7. Finding linkage and provenance for supporting evidence references.
8. Duplicate identifiers and unresolved cross-register references.

## Usage

```sh
node scripts/phase313-governance-supplier-continuity-evidence-assurance-findings-remediation-validation-closure-audit.mjs --input register.json
node scripts/phase313-governance-supplier-continuity-evidence-assurance-findings-remediation-validation-closure-audit.mjs --input register.json --output phase313-report.json
node scripts/phase313-governance-supplier-continuity-evidence-assurance-findings-remediation-validation-closure-audit.mjs --self-test
```

## Output and exit codes

The report contains `schemaVersion`, `readOnly`, `mutated`, `status`, `issues` and summary counts.

- `PASS`: no findings.
- `REVIEW`: warnings only.
- `BLOCKED`: one or more errors.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED. Invalid input or runtime errors may terminate with another non-zero process error.

## Assurance boundary

This script validates the structure and consistency of supplied records. It does not independently assess finding severity, confirm remediation effectiveness, authenticate evidence, establish legal sufficiency of risk acceptance, or prove that the validator is organizationally independent beyond the supplied identity fields. A PASS is not a certification that the full findings population was supplied. Independent review and source-system evidence sampling remain necessary. The audit is local and read-only.

## Execution record

The Git commit records source persistence only. Self-tests, external review, CI, deployment and operational verification are separate activities and must be reported independently.
