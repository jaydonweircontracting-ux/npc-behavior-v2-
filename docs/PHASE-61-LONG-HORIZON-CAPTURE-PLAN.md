# Phase61 — Long-Horizon Evidence Capture Plan Contract

## Purpose
Phase61 begins the next evidence-production stage by validating a deterministic run plan for 1, 30, 365 and 3,650 simulated days, with two matched-seed replicates per horizon. It validates a plan only; it never launches simulations.

## Contract
Each of the eight runs must declare horizon, shared seed for its pair, unique replicate ID, exact command and safe relative artifact path. Capture must include full-state SHA-256, save/load diff, RNG state and scheduler state. The plan must state resource limits and at least three stop conditions.

## Run
```bash
node --check scripts/phase61-long-horizon-capture-plan.mjs
node scripts/phase61-long-horizon-capture-plan.mjs --self-test
node scripts/phase61-long-horizon-capture-plan.mjs --plan artifacts/phase61-capture-plan.json
```

## Safety boundary
The validator does not launch the plan, change runtime, apply patches, commit or deploy. Execution requires a separate operator and the existing authorization/evidence gates.
