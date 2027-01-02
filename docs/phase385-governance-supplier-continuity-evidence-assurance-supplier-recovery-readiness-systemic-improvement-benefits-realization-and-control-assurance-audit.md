# Phase 385 — Systemic Improvement Benefits Realization and Control Assurance

## Purpose

Evaluate whether systemic control improvements have documented measurable benefits, valid baseline-to-outcome comparisons, independent validation, control-assurance results, and evidence that outcomes have persisted. The audit also surfaces unintended-consequence assessment gaps.

## Input contract

The UTF-8 JSON input may contain:

- `benefits[]`: `id`, `improvementId`, `owner`, `metric`, numeric `baseline`, `target`, and `actual`, `direction` (`lower-is-better`, `higher-is-better`, or `informational`), `measuredAt`, `measurementEvidenceRef`, `status`, `validatedBy`, `validatedAt`, `independentValidationRef`, `unintendedConsequencesAssessed`, `sustained`, and `sustainmentObservations`.
- `controlAssurance[]`: `id`, `controlId`, `owner`, `testedAt`, `result` (`effective`, `ineffective`, or `inconclusive`), `testEvidenceRef`, and `remediationLinked`.
- `outcomes[]`: `id`, `benefitId`, `observedAt`, and `evidenceRef`.

Dates must be parseable strings. The exported `evaluate(input, nowValue)` function supports an injected audit clock.

## Checks

1. Benefit record identity, improvement linkage, and accountable ownership.
2. Metric definition, numeric baseline/target/actual, and declared direction.
3. Target achievement and measurement timestamp/evidence reference.
4. Validation identity, date, and independent validation reference for realized benefits.
5. Explicit assessment of unintended consequences.
6. Minimum repeated observations for claims of sustained benefits.
7. Control assurance identity, owner, test date, result, and evidence.
8. Remediation linkage for ineffective controls.
9. Outcome-to-benefit linkage and observation evidence.

## Status and exit codes

- `PASS`: no metadata findings (exit 0).
- `REVIEW`: review-level findings exist (exit 1).
- `BLOCKED`: blocker findings exist (exit 2).

## Usage

```sh
node scripts/phase385-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-systemic-improvement-benefits-realization-and-control-assurance-audit.mjs --input register.json
node scripts/phase385-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-systemic-improvement-benefits-realization-and-control-assurance-audit.mjs --input register.json --output report.json
node scripts/phase385-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-systemic-improvement-benefits-realization-and-control-assurance-audit.mjs --self-test
```

## Limitations

Numeric comparisons depend on consistent units, definitions, and measurement windows supplied by the register. The audit does not authenticate referenced evidence, prove causal attribution, conduct independent control testing, or establish that reported benefits are durable. Metadata completeness and a `PASS` result are not substitutes for substantive assurance.
