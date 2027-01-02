# Phase153 — Preventive Control Revalidation and Regression Audit

## Purpose
Audit periodic repeat testing of Phase152 preventive controls, independent regression review, and evidence-backed disposition of any regression. Read-only.

## Inputs
- Clean Phase152 trend report and source trend record with exact hashes.
- Complete matching preventive-control inventory.
- Recent repeatable test results, test procedure references, evidence hashes, and regression flags for every control.
- Distinct independent tester and regression reviewer, separate from control owners.
- Complete regression inventory with disposition, evidence, and accountable owner.
- Explicit no-control-change, no-record-mutation, no-archive-mutation, no-notification, no-deletion, and no-execution flags.

## Run
```bash
node --check scripts/phase153-preventive-control-revalidation-audit.mjs
node scripts/phase153-preventive-control-revalidation-audit.mjs --self-test
node scripts/phase153-preventive-control-revalidation-audit.mjs --trendReport artifacts/phase152/governance-exception-trend-report.json --trendRecord artifacts/phase152/governance-exception-trend.json --revalidation artifacts/phase153/preventive-control-revalidation.json --out artifacts/phase153/preventive-control-revalidation-report.json
```

## Boundary
A clean result verifies supplied repeat-test and regression evidence only. It does not change controls, remediate regressions, notify owners, mutate records or archives, delete evidence, execute workloads, or change production/runtime state.
