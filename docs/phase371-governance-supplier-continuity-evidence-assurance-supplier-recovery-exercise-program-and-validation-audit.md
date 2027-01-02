# Phase 371 — Supplier Recovery Exercise Program and Validation

## Purpose

Provide a deterministic, read-only audit of supplier recovery exercise register metadata. The audit checks whether exercises are planned and evidenced, whether suppliers participate, whether objectives and recovery targets are measurable, and whether findings are assigned and retested.

This script does **not** conduct an exercise, inspect the contents of referenced evidence, prove that a supplier can recover, or independently validate measured RTO/RPO results.

## Input

Pass a JSON object containing `suppliers[]`. Each supplier may include:

- `supplierId`, `criticality`
- `exercises[]` with `exerciseId`, `scenario`, `scope`, `plannedDate`, `completedDate`
- `participants[]`, `objectives[]`, `recoveryTargets[]`
- `observedResults[]`, `evidenceRefs[]`, `result`, `findings[]`

Recovery targets should identify `dependency`, `rtoMinutes`, and `rpoMinutes`. Findings should include `findingId`, `description`, `owner`, `dueDate`, `status`, and, where applicable, `closureEvidenceRef`, `requiresRetest`, and `retestStatus`.

Dates should be ISO-compatible date or timestamp strings. Evidence references are identifiers only; their contents are not fetched.

## Checks

1. Supplier and exercise identity, scenario, scope, and schedule.
2. Overdue planned exercises and invalid future completion dates.
3. Participant, objective, and success-criteria register presence.
4. Dependency-level RTO/RPO target completeness and non-negative values.
5. Observed result and evidence-reference presence.
6. Contradictory PASS outcomes with blocker findings.
7. Finding ownership, due dates, overdue status, closure references, and required retest status.

## Status model

- `PASS`: no metadata issues detected.
- `REVIEW`: one or more completeness or assurance gaps exist.
- `BLOCKED`: one or more blocker conditions exist.

A PASS is not a certification of operational recovery capability. A reference being present does not establish that evidence is authentic, complete, current, or sufficient.

## Usage

```sh
node scripts/phase371-governance-supplier-continuity-evidence-assurance-supplier-recovery-exercise-program-and-validation-audit.mjs --input supplier-exercises.json
node scripts/phase371-governance-supplier-continuity-evidence-assurance-supplier-recovery-exercise-program-and-validation-audit.mjs --input supplier-exercises.json --output phase371-report.json
node scripts/phase371-governance-supplier-continuity-evidence-assurance-supplier-recovery-exercise-program-and-validation-audit.mjs --self-test
```

Exit codes: `0` PASS, `1` REVIEW, `2` BLOCKED or usage/input failure. The self-test is included but must be run separately; committing the file does not imply it has been executed.
