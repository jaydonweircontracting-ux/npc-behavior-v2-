# Phase 32 — First-Divergence Snapshot Capture & Reserve Writer Telemetry

**Scope:** scripts/docs only. Muse captures the served runtime evidence. Commander owns any `index.html` instrumentation or repair. This phase changes no gameplay behavior.

## Capture objective

The current #1162 evidence has startup clean (`pageErrors=[]`, `goapFoodTick` absent) and good long-run survival counts, but determinism still fails with `peopleDiff=1`, `fieldDiff=1`. The capture must identify the exact first changed field and causal event rather than only reporting aggregate counters.

## A/B protocol for Muse

1. Pin the exact served identity first: requested URL, served build label, raw-served label, index/factory blob identity, and page error list. Reject mixed/stale identity before comparing state.
2. Use one fixed seed, one fresh world reset per run, same browser/runtime configuration, same simulation horizon, same skip cadence and same probe order. No shared mutated page between A and B.
3. At the exact comparison boundary capture the complete canonical serializable game state, the game hash, seed, build and simulated minutes. Do not capture a UI-only summary in place of state.
4. Also capture ordered mutation events from the first divergent interval. Each event: run A/B, simulation minute, monotonic sequence, phase, entity/actor ID, exact field path, before, after, operation, callsite, RNG stream and RNG state/call counter where applicable, scheduler due time/cohort/tie-break index where applicable.
5. Capture checkpoints immediately before and after save/load if the difference appears at a serialization boundary. Preserve pre-save state, serialized payload digest, post-load state, omitted transient/cache fields and normalization rules.
6. Save raw evidence first; derive Phase29 localization and Phase30 trace as separate outputs. Never edit raw captures to make them fit a schema.

### Required A/B artifact

```json
{
  "build": 1164,
  "seed": 42,
  "url": "https://jaydonweircontracting-ux.github.io/npc-behavior-v2-/",
  "identity": {"servedIndexBlob":"...", "servedFactoryBlob":"...", "rawServedLabel":1164},
  "determinism": {
    "runA": {"hash":"...", "seed":42, "build":1164, "simulationMinutes":518400, "state":{"people":[]}},
    "runB": {"hash":"...", "seed":42, "build":1164, "simulationMinutes":518400, "state":{"people":[]}},
    "mutationEvents": [
      {"run":"A","minute":1440,"sequence":10,"phase":"needs","actorId":7,
       "path":"people[0].food","before":4,"after":3,"operation":"decrement",
       "callsite":"eatMeal","rngStream":"food","rngStateBefore":"...","rngStateAfter":"...",
       "schedulerDue":1440,"cohortIndex":0}
    ]
  }
}
```

Use the actual configured horizon; the example minute count is illustrative. Include all NPCs and relevant world/system state. Avoid unstable UI objects, functions and DOM nodes; document exclusions rather than silently dropping simulation state.

## Reserve writer instrumentation contract

Commander must enumerate **every** mutation of communal `stockpile.Berries`, `stockpile.Bread`, and `stockpile.Meat`, including bracket/dynamic-key access, compound operators, helper indirection, load/restore and transfers. A static inventory row is required for each writer:

```json
{"symbol":"yearfastChildReserveFoodStep","file":"index.html","line":171,
 "item":"Berries|Bread|Meat|dynamic","operation":"decrement",
 "instrumented":true,"eventReason":"childReserveFood"}
```

Each runtime event must include:
- `sequence`: strictly increasing within a run;
- `minute`: exact simulation minute (not wall-clock);
- `item`, signed `delta`, `before`, `after`;
- `reason`: stable enum such as childReserveFood, adultMeal, goapConsume, marketRestock, berryHarvest, farmHarvest, wheatToBread, decay, inventoryTransfer, loadRestore;
- `callsite`: function/symbol and source line;
- `actorId` or null, `phase`/cohort, run ID;
- for any random decision: RNG stream, draw count/state before and after;
- for scheduled activity: due minute, actual minute, queue/cohort order.

Capture `initialBalances`, `finalBalances`, and all events in sequence. Record a ledger event for each item-level write (do not collapse a multi-item transaction into an aggregate event). Event logging must not consume RNG or change mutation ordering.

## Machine validation

```sh
node scripts/phase32-evidence-contract.mjs --self-test
node scripts/phase32-evidence-contract.mjs --input artifacts/phase32-capture.json
node scripts/phase29-determinism-localizer.mjs --report artifacts/phase26-orchestrator-report.json --evidence artifacts/phase32-capture.json
node scripts/phase30-mutation-trace.mjs --localization artifacts/phase29-determinism-localization.json --run artifacts/phase26-orchestrator-report.json --evidence artifacts/phase32-capture.json
node scripts/phase31-reserve-ledger-auditor.mjs --input artifacts/phase31-reserve-ledger.json
```

Phase32 returns `CAPTURE_COMPLETE` only if A/B snapshots are present and comparable, and reserve writer inventory/events/balances are complete. It reports first field paths but does not claim a causal source without mutation evidence.

## Commander repair rule

- First compare identity, seed, build and simulated horizon.
- Identify first changed path, then first event changing it.
- Trace writer → RNG draw/order → scheduler/cohort → dependent state.
- If snapshots match until save/load, compare serialized payload and restore path.
- Fix the earliest proven causal edge only; preserve unrelated scheduler cadence, RNG draw count/order, service-before-drain ordering and save schema.
- Add a regression fixture using the exact seed, horizon and first-divergence event.

## Current evidence boundary

Muse reports #1162 startup clean and +1/+10 year population growth, but deterministic comparison remains failed (`peopleDiff=1`, `fieldDiff=1`). The #1162 report does not identify the differing field or cause. The raw-served label gate also reported false due to stale hardcoded #1157 logic in served code; treat identity as unverified until commander fixes the gate and a new served build proves the labels. Phase32 must not reinterpret a failed identity gate as a valid determinism comparison.

## Acceptance gates

- A/B: same served build/blob, seed, runtime, horizon, reset and probe sequence.
- Snapshots: complete, canonical, and saved without mutation between capture and serialization.
- Determinism: both hashes, full state diff, peopleDiff and fieldDiff retained.
- Mutation trace: earliest event has path, before/after, callsite, minute and sequence; RNG/scheduler metadata included when relevant.
- Reserve: exhaustive writer inventory, every event complete, exact per-item reconciliation and no unlogged writer.
- Missing evidence remains `PARTIAL_UNVERIFIABLE` / `NOT_RUN`; never coerce missing to zero or PASS.
