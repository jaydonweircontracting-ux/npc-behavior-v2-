# Phase 299 — Supplier Continuity Dependency Mapping and Recovery-Test Validation Audit

## Purpose
Review whether supplier continuity dependencies are mapped to internal services, assigned owners and criticality, and represented in recovery-test evidence. The audit also flags possible single points of failure and circular service dependency relationships.

## Input
JSON register containing:
- `suppliers`: supplier records with stable `id` values.
- `dependencies`: records with `id`, `serviceId`, optional `dependsOnServiceId`, `supplierId`, `dependencyType`, `criticality`, `owner`, `singlePointOfFailure`, optional `mitigation`, and evidence references (`uri` or `reference`).
- `recoveryTests`: records with `id`, `testedAt`, `scenario`, `scope`, `result`, `dependencyIds`, `participants`, `observations`, `evidence`, and optional `actionReference`.

## Checks
1. Stable and unique dependency identifiers.
2. Supplier and internal-service linkage.
3. Dependency type, criticality, accountable owner, and evidence.
4. Mitigation or risk acceptance for declared single points of failure.
5. Recovery-test date, scenario, scope, result, participants, observations, and traceable evidence.
6. Recovery-test linkage to known dependencies and follow-up for failed tests.
7. Cycles in the supplied directed service dependency graph.

The graph direction is `serviceId` depends on `dependsOnServiceId`. A cycle is flagged for review because it may reflect a real circular dependency or incorrect mapping direction. It is not automatically classified as a defect.

## Usage
```sh
node scripts/phase299-governance-supplier-continuity-dependency-mapping-recovery-test-validation-audit.mjs --self-test
node scripts/phase299-governance-supplier-continuity-dependency-mapping-recovery-test-validation-audit.mjs --input ./supplier-dependency-register.json
node scripts/phase299-governance-supplier-continuity-dependency-mapping-recovery-test-validation-audit.mjs --input ./supplier-dependency-register.json --output ./phase299-report.json
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED

## Assurance boundary
This is a local, read-only structural audit. It does not discover dependencies, validate architecture diagrams, test failover, contact suppliers, authenticate evidence, or prove operational resilience. Results are limited to the supplied register and defined checks.
