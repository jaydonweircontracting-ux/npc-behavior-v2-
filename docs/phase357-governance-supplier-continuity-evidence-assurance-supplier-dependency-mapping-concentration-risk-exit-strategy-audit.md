# Phase 357 — Supplier Dependency Mapping, Concentration Risk, and Exit Strategy

## Purpose
A read-only audit of supplier/dependency register completeness, concentration indicators, substitutability evidence, and documented exit readiness.

## Input
JSON object with optional arrays:
- `suppliers`: `id`, `name`, `owner`, `serviceCriticality`, `active`, `region`, `technologyOrService`, `concentrationAssessment`, `geographicConcentration`, `geographicMitigation`, `technologyConcentration`, `technologyMitigation`.
- `dependencies`: `id`, `supplierId`, `consumerSystem`, `dependencyType`, `criticality`, `singlePointOfFailure`, `mitigation`.
- `alternatives`: `id`, `dependencyId`, `supplierId`, `qualified`, `validationEvidence`, `tested`.
- `exitPlans`: `id`, `supplierId`, `owner`, `trigger`, `transitionPlan`, `dataPortabilityPlan`, `terminationRequirements`, `ready`, `validationEvidence`, `lastTestedAt`.

## Checks
- Stable supplier/dependency identifiers and referential integrity.
- Dependency consumer, type, criticality, and single-point-of-failure mitigation.
- Supplier concentration assessment, including geographic and technology concentration mitigations.
- Alternative supplier linkage, qualification evidence, and tested substitutability.
- Exit-plan ownership, trigger, transition, portability, termination, and readiness evidence.

## Status and severity
- `BLOCKED`: one or more blocker findings, including unresolved dependency/exit references, unmitigated declared single points of failure, missing transition plans, or unsupported readiness claims.
- `REVIEW`: incomplete classifications, missing owners/evidence, untested alternatives, or unassessed concentration.
- `PASS`: no findings against the supplied register fields.

## Usage
```sh
node scripts/phase357-governance-supplier-continuity-evidence-assurance-supplier-dependency-mapping-concentration-risk-exit-strategy-audit.mjs --input supplier-register.json
node scripts/phase357-governance-supplier-continuity-evidence-assurance-supplier-dependency-mapping-concentration-risk-exit-strategy-audit.mjs --input supplier-register.json --output phase357-report.json
node scripts/phase357-governance-supplier-continuity-evidence-assurance-supplier-dependency-mapping-concentration-risk-exit-strategy-audit.mjs --self-test
```

## Limitations
This script evaluates supplied metadata only. A PASS does not prove that dependency maps are complete, suppliers are operationally substitutable, geographic/technology risks are correctly identified, contracts permit exit, data can actually be exported, or transition plans have succeeded. Validate source records, contracts, technical architecture, and observed exit exercises independently. It performs no network access and changes no files other than an explicitly requested report output.
