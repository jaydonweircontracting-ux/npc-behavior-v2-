# Phase 386 — Benefits Sustainability and Post-Implementation Assurance

## Purpose

Assess whether recorded improvements remain measurable after implementation, whether operational ownership and adoption have transferred, and whether review, expiry, regression, and revalidation arrangements are defined. This is a read-only metadata audit; it does not inspect referenced evidence or establish that a real-world benefit has occurred.

## Input

Provide a JSON object with a `benefits` array. Each benefit may contain:

| Field | Meaning |
|---|---|
| `id` | Stable, unique benefit identifier |
| `owner` | Accountable benefit owner |
| `operationalOwner` | Owner responsible for ongoing operation |
| `adoptionStatus` | Use `adopted` when operational adoption is confirmed |
| `baseline`, `target`, `latestActual` | Numeric measurement values |
| `direction` | `higher` or `lower`, defining target direction |
| `nextReviewAt` | ISO date/time for next post-implementation review |
| `expiresAt` | Optional ISO date/time after which the benefit claim expires |
| `observations` | Dated measurements with `at`, numeric `value`, and evidence reference |
| `revalidationEvidence` | Reference to post-implementation revalidation |
| `regressionTrigger` | Defined measurable trigger for reopening or intervention |

## Audit checks

- Stable IDs and duplicate detection.
- Named benefit and operational owners.
- Explicit adoption status.
- Numeric baseline, target, latest actual, and valid measurement direction.
- Latest result against the stated target.
- Due/overdue review dates and benefit expiry.
- At least two dated observations, valid values, and evidence references.
- Directional regression between earliest and latest valid observations.
- Presence of revalidation evidence references and regression triggers.

## Status and exit codes

- `PASS` — no issues detected in the supplied metadata.
- `REVIEW` — one or more assurance gaps or exceptions require review.
- `BLOCKED` — one or more blocking register-integrity issues exist.
- CLI exit code: 0 for PASS, 1 for REVIEW, 2 for BLOCKED.

A PASS is not a certification of effectiveness. Evidence references are not opened or authenticated, and observations are not independently measured. The trend check compares the earliest and latest valid observations; it is a signal for review, not causal proof. The evaluator uses an injectable clock for deterministic evaluation.

## Usage

```sh
node scripts/phase386-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-benefits-sustainability-and-post-implementation-assurance-audit.mjs --input benefits-register.json
node scripts/phase386-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-benefits-sustainability-and-post-implementation-assurance-audit.mjs --input benefits-register.json --output phase386-report.json
node scripts/phase386-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-benefits-sustainability-and-post-implementation-assurance-audit.mjs --self-test
```

The audit reads the supplied register and writes only its report output. It does not modify the register, application runtime, game state, or repository files.
