# Phase79 — Repair Outcome Monitoring and Long-Horizon Regression Watch

## Purpose

Audit longitudinal evidence after a repair has passed independent reproduction. Require three monitoring windows—short, medium and long—with the same repaired commit/runtime identity. The default evidence plan targets approximately 1 day, 30 days and 365 simulated days; actual durations are recorded and must be positive.

## Required monitoring evidence

Every horizon must include:
- Exact repaired commit, runtime SHA-256 and served build identity.
- Determinism evidence: initial/final/replay state hashes and zero mismatches.
- Population accounting: initial/final population, births, deaths, extinctions and zero unexplained population delta.
- Save/load equivalence: matching pre-save and post-load hashes and zero state differences.
- Runtime health: zero page errors, unhandled rejections and crashes.
- Performance: elapsed time, p95/max tick time and an explicit p95 budget that is met.
- Provenance hashes for artifact index, command log and metrics, plus source run ID.

The campaign must bind the exact Phase78 audit hash and include collector, environment, time window, environment lock, monitoring plan and raw evidence bundle hashes.

## Run

```bash
node --check scripts/phase79-repair-outcome-monitor.mjs
node scripts/phase79-repair-outcome-monitor.mjs --self-test
node scripts/phase79-repair-outcome-monitor.mjs \
  --phase78-audit artifacts/phase78/reproduction-audit.json \
  --monitoring artifacts/phase79/long-horizon-monitoring.json \
  --out artifacts/phase79/stability-audit.json
```

Accepted status: `REPAIR_LONG_HORIZON_STABILITY_CONFIRMED`.

## Authority boundary

Phase79 audits supplied monitoring evidence only. It does not start or advance simulations, alter game files, write runtime state, commit, merge or deploy. A passing report does not prove unmeasured horizons; keep all horizon labels and run provenance explicit. Missing evidence, drift, unexplained population changes, save/load divergence, errors, crashes or performance-budget failures reject the campaign.
