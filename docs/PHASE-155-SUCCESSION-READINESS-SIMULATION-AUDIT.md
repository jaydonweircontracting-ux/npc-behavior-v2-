# Phase155 — Succession Readiness Simulation and Recovery Audit

## Purpose
Audit tabletop unavailability scenarios for every registered control, verifying backup readiness, simulated activation, recovery, and restoration evidence. No live owner transfer or activation is performed.

## Inputs
- Clean Phase154 ownership/succession report and original ownership register with exact hashes.
- At least one scenario per registered control, identifying unavailable owner and designated backup.
- Qualified/available backup, activation procedure and simulation evidence hashes.
- Recovery procedure, successful recovery test, and simulated restoration to primary ownership.
- Distinct operator and independent observer, separate from all owners and backups.
- Recent test timestamp and explicit no-live-activation/no-transfer/no-notification/no-mutation/no-execution flags.

## Run
```bash
node --check scripts/phase155-succession-readiness-simulation-audit.mjs
node scripts/phase155-succession-readiness-simulation-audit.mjs --self-test
node scripts/phase155-succession-readiness-simulation-audit.mjs --ownershipReport artifacts/phase154/control-ownership-succession-report.json --ownershipRegister artifacts/phase154/control-ownership-register.json --readiness artifacts/phase155/succession-readiness-simulation.json --out artifacts/phase155/succession-readiness-report.json
```

## Boundary
A clean result verifies tabletop readiness evidence only. It does not activate backups, transfer ownership, send notifications, mutate records or archives, delete evidence, execute workloads, or change production/runtime state.
