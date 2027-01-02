# Phase 334 — Alternate Supplier Qualification, Substitution Feasibility, Capacity Validation, and Transition Readiness Audit

## Purpose

Assess whether documented alternate suppliers are qualified, capable of replacing a primary dependency, supported by current capacity evidence, and operationally ready for transition. The evaluator is deterministic and read-only.

## Input

A JSON object containing `alternates` and optional `policy.validationMaxAgeDays` (default 365). Each alternate record supports:

| Field | Purpose |
|---|---|
| `alternateId` | Unique alternate record identifier |
| `primaryDependencyId` | Primary dependency the alternate can replace |
| `alternateSupplierId` | Alternate supplier identifier |
| `qualificationStatus` | Must be `approved` to clear qualification review |
| `dueDiligenceEvidenceId` | Due diligence evidence reference |
| `capabilityEvidenceId` | Capability/technical qualification reference |
| `transitionPlanId` | Documented substitution/transition plan |
| `compatibilityValidated` | Explicit compatibility decision |
| `regulatoryRequirementsValidated` | Explicit regulatory/contractual validation |
| `testingRequired`, `testingEvidenceId` | Substitution test requirement and evidence |
| `capacityValidatedPct` | Validated capacity percentage |
| `requiredCapacityPct` | Capacity needed to cover the target dependency |
| `capacityValidatedAt` | Date capacity was last validated |
| `transitionLeadTimeDays` | Expected transition lead time |
| `activationCriteria` | Conditions for activating the fallback |
| `owner` | Accountable internal owner |
| `transitionExerciseCompleted` | Whether a transition exercise was completed |
| `status` | Set to `unavailable` or `disqualified` when applicable |

## Checks

1. Unique alternate identity and linkage to both primary dependency and alternate supplier.
2. Explicit approval and due diligence/capability/transition evidence references.
3. Technical compatibility and regulatory/contractual validation.
4. Required testing and evidence.
5. Capacity sufficiency against required capacity.
6. Capacity validation date and configurable freshness window.
7. Transition lead time, plan, activation criteria, and accountable owner.
8. Completed transition exercise and alternate availability.

## Output and assurance boundary

Output includes schema/phase identifiers, read-only flags, evaluation timestamp, status, issues, and summary counts.

- `PASS`: no gaps or adverse findings in supplied records.
- `REVIEW`: qualification or readiness evidence is incomplete or requires human assessment.
- `BLOCKED`: structural linkage or capacity/availability blockers are present.

This audit evaluates supplied records only. It does not independently contact suppliers, validate their financial or operational claims, test real capacity, establish legal substitutability, or execute a transition.

## Usage

```bash
node scripts/phase334-governance-supplier-continuity-evidence-assurance-alternate-supplier-qualification-substitution-feasibility-capacity-validation-transition-readiness-audit.mjs --input alternates.json
node scripts/phase334-governance-supplier-continuity-evidence-assurance-alternate-supplier-qualification-substitution-feasibility-capacity-validation-transition-readiness-audit.mjs --input alternates.json --output phase334-report.json
node scripts/phase334-governance-supplier-continuity-evidence-assurance-alternate-supplier-qualification-substitution-feasibility-capacity-validation-transition-readiness-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED, and `2` for invocation errors. The exported `evaluate(input, nowValue)` accepts a fixed timestamp for deterministic testing.
