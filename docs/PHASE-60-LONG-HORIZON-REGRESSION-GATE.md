# Phase60 — Post-Change Long-Horizon Determinism Evidence Gate

## Purpose
Phase60 validates long-horizon deterministic regression evidence after a bounded runtime change has passed Phase59 evidence acceptance. It is read-only and does not launch simulations or mutate the game.

## Required horizons
Exactly 1, 30, 365 and 3,650 simulated days. Each horizon requires two independent matched runs with the same seed and:
- Identical full-state SHA-256 values.
- Exact simulated-day completion.
- Matching births, deaths and population.
- Zero save/load differences in both runs.
- RNG, scheduler cadence, service ordering and population accounting invariants.
- Independent reviewer, method and timestamp.

## Run
```bash
node --check scripts/phase60-long-horizon-regression-gate.mjs
node scripts/phase60-long-horizon-regression-gate.mjs --self-test
node scripts/phase60-long-horizon-regression-gate.mjs --phase59-report artifacts/phase59-execution-evidence-bundle-gate.json --evidence artifacts/phase60-long-horizon-evidence.json
```

## Safety boundary
A pass accepts supplied evidence only. It does not run the simulation, change runtime, authorize another patch, commit or deploy. Any missing horizon, state-hash divergence, save/load difference, invariant failure or missing independent review rejects the evidence.
