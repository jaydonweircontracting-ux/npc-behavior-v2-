# Phase 30 — Determinism Mutation Trace & Reserve Cliff

**Scope:** scripts/docs only. Runtime owner retains `index.html`. This phase does not claim to locate a live writer without runtime/source-map evidence.

## Deliverables

- `scripts/phase30-mutation-trace.mjs`: consumes Phase 29 changed paths, optional writer map/runtime mutation events, and a year-skip report. It classifies changed paths into NPC/world/RNG/scheduling/serialization families; attaches only explicitly supplied source writer and mutation evidence; outputs unresolved paths and ordered next checks.
- The same report carries the reserve cliff analysis. Missing reserve inputs remain incomplete. A zero minimum with a positive end reserve is reported as a recovered cliff, not dismissed as an end-state contradiction.

## Run

```sh
node scripts/phase30-mutation-trace.mjs --self-test
node scripts/phase30-mutation-trace.mjs \
  --localization artifacts/phase29-determinism-localization.json \
  --run artifacts/phase26-orchestrator-report.json \
  --evidence artifacts/phase30-trace-evidence.json
```

The evidence file is optional for report generation but required for writer-level causal attribution. Suggested shape:

```json
{
  "sourceMap": [
    {"path":"people[0].food","file":"index.html","line":123,"symbol":"eatMeal","operation":"decrement"}
  ],
  "mutationEvents": [
    {"path":"people[0].food","minute":120,"phase":"survival","actor":17,"operation":"decrement","delta":-1,"sequence":44}
  ],
  "rngCalls": [{"stream":"food","before":12,"after":13,"callsite":"chooseMeal"}],
  "phaseOrder": ["world","survival","brain"],
  "serializationEvents": [{"phase":"save","field":"people","count":6}],
  "reserveSampling": {"mode":"every-write","complete":true},
  "reserveEvents": [{"minute":120,"item":"Berries","delta":-1,"reason":"childReserveFood","actor":17,"before":2,"after":1}],
  "reserveWriters": [{"reason":"childReserveFood","file":"index.html","line":169}]
}
```

## Determinism trace procedure

1. Run Phase 29 against the exact same A/B snapshots; retain hashes, declared peopleDiff/fieldDiff and all changed paths.
2. Identify the earliest divergent simulation minute and phase. Do not begin with the largest downstream field.
3. For each changed path, enumerate every writer and reader in source. Record file/line/symbol and operation; if source search has not found all writers, leave it unresolved.
4. Capture per-event before/after values, actor/entity ID, simulation minute, phase/cohort, sequence number, and callsite. For RNG-sensitive paths also capture stream identity, call count, state before/after, and draw purpose.
5. Compare scheduling boundaries: due timestamp, accumulated remainder, actor/cohort ordering, tie-breaks, service-before-drain ordering, and fallback interval. Distinguish scheduler differences from ordinary state differences.
6. Compare serialization at the first save/load boundary: pre-save canonical state, serialized payload, post-load state, transient cache exclusions, numeric normalization and entity ordering.
7. Build a causal chain: first divergent event → writer → affected state → downstream consequences. A matching path name alone is not proof.
8. Commander sequences the smallest repair at the earliest proven causal edge. Preserve RNG draw count/order, scheduler cadence, service ordering, candidate ordering and save schema unless the evidence specifically proves one is causal and the owner approves the change.
9. Add a regression fixture that fails on the exact first divergent path/event and passes on both repeated same-seed runs and save/load replay.

## #1158 reserveMin=0 / end reserve=2122 (+1y), 96 (+10y)

### What the code proves

- The reserve metric is a **sampled minimum**. `yearfastStockpileReserveUnits()` totals Berries/Bread/Meat and updates `__yearfastReserveMin` only when called (index.html:109). A reported zero therefore means at least one helper call observed zero; it is not merely an end-of-run value. It is not a write-complete ledger, so it can miss unsampled within-step lows.
- Child reserve meals select one available unit from Berries/Bread/Meat and subtract exactly one (index.html:169). The child service cohort checks eligible children and invokes this service before need drain (index.html:855). Multiple hungry children can therefore consume multiple reserve units in a cohort.
- Surplus collection is hysteretic: it stops at/above 800 and resumes only at/below 600 (index.html:243 onward). This is a forage throttle, **not a protected reserve floor**. It does not prevent consumers or other systems from spending the reserve below 600.
- Farm production is intermittent, gated to a 360-game-minute cadence, harvests up to 12 ripe crops per pass, and converts Wheat into Bread (index.html:152-160, :928). Production later in the run can restore reserve after a zero trough.
- A post-latch reserve harvest path is invoked below 240 (index.html:531), another recovery mechanism rather than a hard floor.
- Market restocking transfers Bread/Berries above three units from communal stockpile into merchant inventory (index.html:2649-2652). Whether that caller is active during the exact #1158 run must be established by event telemetry.
- Adult GOAP deferral is conditional on reserve >600 and a farm audit having run (index.html:146, :8847); it does not lock the shared reserve or disable child meals/market transfers.

### Interpretation (evidence-bounded)

The #1158 values are consistent: the run sampled an empty reserve at least once, then production/foraging replenished it before the end. The code exposes plausible drawdown and recovery mechanisms, but the aggregate summary does **not** identify which writer caused the first zero. Do not claim market restock or child meals caused the #1158 cliff without timestamped deltas.

### Required commander instrumentation and acceptance gate

- Instrument every write to Berries/Bread/Meat through one ledger: signed delta, reason, actor, item, game minute, phase, sequence, before and after.
- Sample the aggregate reserve on every ledger write and around each service cohort; record first zero and minimum.
- Separate sinks: child reserve meal, adult bulk meal, GOAP consume, market restock, decay/spoilage, reproduction/birth gate if it mutates stock, and any other writer found by exhaustive search.
- Separate sources: berry harvest/deposit, farm harvest, wheat-to-bread conversion, carried-inventory deposits, load/restore.
- Reconcile exactly: start + deposits − withdrawals = end. No unexplained delta, negative reserve, or unlogged writer.
- Proposed survival gate: communal reserve must not reach zero during a passing long-run proof. If an approved lower floor is chosen, define it explicitly and show the service behavior that preserves it without starving actors. End reserve alone is not sufficient.
- Repeat +1/+10/+100 and determinism ×2 with unchanged seed, and retain child-service-before-drain proof. No cadence change as part of instrumentation.

## Synthetic fixture coverage

The self-test verifies: exact path classification; source-map attribution only when explicit; RNG mutation attachment; unresolved fields remain partial; scheduling and serialization are separated; reserveMin=0/end=2122 is a recovered cliff; and no source writer is fabricated.

## Status semantics

- `TRACE_MAPPED`: every changed path has at least one explicit source writer or runtime mutation event. This is mapping, not proof that the writer is causal.
- `PARTIAL_TRACE`: some paths have evidence, others remain unresolved.
- `NO_DIVERGENCE_PATHS`: no paths were supplied; not a determinism pass.
- `CLIFF_RECOVERED`: reserve minimum zero and positive end reserve.
- `INCOMPLETE`: missing minimum or end reserve.
- Missing input files yield `PARTIAL_UNVERIFIABLE`; no missing evidence is converted to PASS.
