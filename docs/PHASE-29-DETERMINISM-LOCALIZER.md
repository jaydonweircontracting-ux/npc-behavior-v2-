# Phase 29 — Determinism field localization

Run after a Phase 26/27B orchestrator capture:

```sh
node scripts/phase29-determinism-localizer.mjs \
  --report artifacts/phase26-orchestrator-report.json \
  --evidence artifacts/phase26-muse-evidence.json
```

The localizer compares the actual A/B state snapshots and emits exact changed paths, separating NPC/people fields from other top-level state. It also reports the two hashes and declared `peopleDiff`/`fieldDiff` counters.

- `PASS` requires both snapshots, both hashes, both declared counters, equal hashes, zero counters and identical snapshots.
- `FAIL` identifies unequal hashes, changed snapshots or non-zero declared counters.
- `NOT_RUN` means required evidence is missing. Missing snapshots never imply zero differences.
- The output caps displayed paths at 1,000 while retaining the exact total and a truncation flag.

Synthetic validation:

```sh
node scripts/phase29-determinism-localizer.mjs --self-test
```

The report is diagnostic, not a substitute for the independent evidence auditor. It does not mutate game state or run the simulation.
