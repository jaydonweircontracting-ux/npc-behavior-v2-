# Phase45 — Population Ledger Auditor

Scripts/docs only; no runtime instrumentation or behavior changed.

## Purpose

Explain population divergence through person identity and lifecycle events, rather than assuming that a lower final population means pruning. The auditor reconciles initial people, births, deaths, arrivals, departures, explicit removals and final living identities.

## Required capture

Each run must include exact identity fields, empty page error/rejection arrays, initial and final person identity lists, and ordered population events:
- `birth`, `death`, `arrival`, `departure`, `remove`
- `personId`, `sequence`, `minute`, `reason`, `caller`, `ownerFunction`

Capture three or more independent replicates per tested build and preserve the same seed, horizon and scenario as Phase44. This auditor validates each run's accounting; Phase44 compares cross-build first divergences.

## Interpretation

An explicit remove event is reported as a pruning candidate with its reason and caller. It is not automatically classified as erroneous. A person missing from the final living set without a death, removal or departure record is unexplained. A birth ledger must include child IDs; counts alone cannot reconcile identities.

The reconciliation equation is initial + births + arrivals - deaths - departures - non-death removals = final living population. If event semantics intentionally differ (for example, historical dead records remain in the people array), the capture adapter must report the living identity set and explicitly document that convention.

## Run

```bash
node --check scripts/phase45-population-ledger-auditor.mjs
node scripts/phase45-population-ledger-auditor.mjs --self-test
node scripts/phase45-population-ledger-auditor.mjs --input artifacts/phase45-population-ledger.json
```

Missing replicates or identity failures are `PARTIAL_UNVERIFIABLE`. Any unexplained membership/accounting discrepancy is `POPULATION_LEDGER_MISMATCH`. A reconciled ledger is not proof of healthy population dynamics or correct reproduction policy.
