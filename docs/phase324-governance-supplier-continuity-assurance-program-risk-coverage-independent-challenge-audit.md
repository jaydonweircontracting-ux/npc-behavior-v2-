# Phase 324 — Supplier Continuity Assurance Program, Risk Coverage and Independent Challenge Audit

## Purpose
Assess whether a supplier-continuity assurance program has accountable governance, a reviewed risk register, mapped controls, a risk-based assurance plan and documented independent challenge.

## Input
JSON object with:
- `program`: `name`, `owner`, `periodStart`, `periodEnd`, `riskAppetiteReference`.
- `risks[]`: `id`, `description`, `owner`, `rating`, `treatment`, `reviewed`.
- `controls[]`: `id`, `description`, `owner`, `riskId`, `frequency`, `designAssessmentComplete`.
- `assurancePlan[]`: `id`, `controlId`, `method`, `assessor`, `dueDate`, `scope`, `independent`, `status`, `evidenceId`.
- `independentReviews[]`: `id`, `reviewer`, `date`, `scope`, `conclusion`, `conflictDeclared`, `managementResponse`, `evidenceId`.
- `evidence[]`: unique `id`, `uri` or `reference`, optional `verified`.

## Checks
- Program identity, ownership, assurance period and risk-appetite reference.
- Risk register completeness, accountable owners, treatments and review state.
- Control ownership and risk mapping; every risk must map to a control.
- Assurance coverage; every control must have a planned assurance activity.
- Activity scope, method, assessor, independence, status and evidence link.
- Independent reviewer identity, scope, conclusion, conflict declaration and management response.
- Evidence id uniqueness, link resolution and retrievable references.

## Usage
```sh
node scripts/phase324-governance-supplier-continuity-assurance-program-risk-coverage-independent-challenge-audit.mjs --input assurance-plan.json
node scripts/phase324-governance-supplier-continuity-assurance-program-risk-coverage-independent-challenge-audit.mjs --input assurance-plan.json --output assurance-report.json
node scripts/phase324-governance-supplier-continuity-assurance-program-risk-coverage-independent-challenge-audit.mjs --self-test
```

## Status and exit codes
`PASS` means no findings; `REVIEW` means non-blocking evidence or assessment gaps; `BLOCKED` means mandatory program, mapping, coverage or independent-review requirements are absent. Exit codes: 0 PASS, 1 REVIEW or self-test failure, 2 BLOCKED or execution/input error.

## Assurance boundary
This tool assesses only supplied assertions. It does not validate risk appetite, prove assessor independence, authenticate evidence, test controls, or establish legal/regulatory compliance. Human governance and independent operational testing remain necessary.
