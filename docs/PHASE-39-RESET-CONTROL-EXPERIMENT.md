# Phase 39 — Reset carryover control experiment

Status: experimental protocol only. No runtime implementation or reset semantics changed.

## Question

Does the internal repeat divergence arise specifically from state accumulated during a long +10-year simulation, from the repeat mechanism itself, or from a general difference between fresh and repeated-run setup?

The reported #1166 observations are: fresh A/B snapshots match byte-for-byte except savedAt; internal repeat after +10 years diverges across 347 person records (Kate alive in one outcome and dead/frozen in the other); RNG restoration is reported; no simulation Math.random use was found. These are reported observations, not independently reproduced here. Cache/generation/job carryover remains a hypothesis.

## Experimental arms

Run all arms on the same exact served build, index blob, browser/runtime, device, seed, initial save/state, horizon, skip cadence, probe order and instrumentation build. Use at least three repetitions per arm, with run labels blinded or randomized where practical.

| Arm | Sequence | What it isolates |
|---|---|---|
| F — fresh control | hard reload/new context; initialize seed S; run horizon H once | canonical baseline |
| R0 — repeat without long run | initialize S; run short neutral warm-up W; invoke the exact internal repeat/reset path; run H | repeat machinery without +10-year accumulated state |
| R10 — repeat after long run | initialize S; run +10-year horizon; invoke the exact same internal repeat/reset path; run H | effect of accumulated long-run state |
| R10-sham | initialize S; run +10-year horizon; capture all diagnostics; do not reset; start a new clean page/context with S and run H | distinguishes stale in-process carryover from deterministic long-run state effects |
| R10-reset-control | initialize S; run +10 years; invoke internal reset; then hard-recreate all world/run scopes using the normal New Game constructor; run H | tests whether the normal constructor clears something internal repeat leaves behind |

Do not substitute a page reload for the internal repeat in R0/R10. The internal repeat is the treatment under investigation. F and R10-sham are separate controls.

## Fixed protocol

1. Pin and record raw header build, menu build, runtime build, manifest build and exact served index blob. Reject the entire experiment if any disagree.
2. Capture browser/runtime version, device, viewport, seed, save digest, horizon in simulated minutes, skip-button sequence and instrumentation revision.
3. Use a clean browser context for each independent replicate. Disable unrelated extensions and background tabs; do not change throttling or visibility between arms.
4. Before any simulation tick, capture the complete state and transient-state fingerprint.
5. Run F, R0, R10, R10-sham and R10-reset-control with identical deterministic inputs. Keep the same order of probe calls; instrumentation must not consume simulation RNG or mutate simulation state.
6. For R0/R10, call the exact same internal repeat entry point. Record the reset function name and stack/callsite; do not manually clear caches between runs.
7. Capture the state immediately before reset, immediately after reset but before world construction, after world construction but before tick one, at first divergence, and at horizon end.
8. Repeat each arm at least three times. If results vary within an arm, preserve all traces and classify the arm as nondeterministic; do not average away divergence.
9. Compare full canonical state, per-person fields, event order, resource ledgers, RNG and transient fingerprints. Exclude only savedAt or explicitly non-simulation metadata proven irrelevant.

## Mandatory hooks / capture points

Instrumentation must be read-only and must not consume or restore RNG itself.

### Lifecycle hooks
- runStart(runId, arm, seed, build, blob, horizon)
- resetEnter(resetFunction, callerStack, runId)
- resetExit(resetFunction, callerStack, runId)
- worldConstructEnter/Exit(worldId, generation)
- firstSimulationTick(runId, minute, tickSequence)
- runEnd(runId, simulatedMinutes, stateHash)

### State-family fingerprints

For every Phase38 inventory symbol, record owner scope, type, size/length, generation/revision, stable content digest where serializable, and object identity token. Do not serialize WeakMap contents; instrument their set/delete/clear operations with counts and per-run generation stamps.

Required families: pathValidationMemo and exact-position/segment memo; obstacle grid, obstacleGridGeneration and blocked-cell stamps; pending/in-flight path jobs, retry queues, job IDs and sequence counters; candidate/frontier/version caches; food/supply/water target maps and source revisions; scheduler heap, due-event queue, cohort cursor, event sequence and next due time; every RNG stream state and draw counter; serializer staging, post-load caches and pending callbacks; profiling accumulators and diagnostics; old-world object references and registries.

### First-write trace

For each transient symbol, instrument its first write after reset with:
{runId, arm, minute, sequence, symbol, operation, beforeDigest, afterDigest, caller, actorId, worldId, generation}.

For path jobs also include enqueue/dequeue, job ID, target, result, cancellation and originating actor. For scheduler events include event ID, due minute, sequence/tie-break and cohort. For cache writes include key digest, value digest, invalidation reason and hit/miss counters.

### Determinism hooks

- Record RNG state/counter at reset entry, reset exit, before tick one and at every first divergent event.
- Record obstacle generation/digest and path memo/job queue fingerprints at the same boundaries.
- Record the earliest A/B mismatch by simulated minute and mutation sequence, not only end-state differences.
- Preserve full A/B snapshots and the first 20 divergent person IDs/fields; do not limit the actual comparison to 20.

## Decision rules

| Observation | Supported conclusion |
|---|---|
| F stable; R0 diverges; R10 also diverges | repeat/reset path is suspect independent of long-run accumulation |
| F and R0 stable; R10 diverges; first mismatch follows stale cache/job/generation state | long-run carryover supported; exact symbol must be named by trace |
| R10 and R10-sham both diverge identically | long-run state or horizon effect, not proof of reset leakage |
| R10 diverges; R10-reset-control matches F | normal constructor clears something internal repeat leaves behind |
| All arms diverge at same simulation event with matching transient fingerprints | investigate simulation ordering, actor/world state or instrumentation, not cache-reset assumptions |
| Only one replicate differs | flaky/uncontrolled condition; no causal claim |

A causal claim requires: (a) earliest differing transient symbol/event, (b) write/callsite and owner, (c) reset omission or stale value proof, (d) minimal targeted correction, and (e) disappearance of the divergence in at least three repeat trials without changing RNG or scheduler semantics.

## Safety and validity gates

- Served identity mismatch, missing blob, nonzero page error or unhandled rejection invalidates the run.
- Missing hook, incomplete symbol inventory, missing write trace or missing pre/post reset fingerprint yields PARTIAL_UNVERIFIABLE.
- Instrumentation may not add random draws, change event ordering, call pathfinding, mutate game objects or add asynchronous scheduling.
- Do not clear caches manually in only one arm.
- Do not modify survival, needs, service ordering, scheduler cadence, path-selection semantics or RNG behavior during the experiment.
- Keep raw artifacts for every replicate; summary metrics are not substitutes for snapshots.

## Output artifact

Produce artifacts/phase39-reset-control-experiment.json with identity and environment; arm/replicate configuration; lifecycle timestamps and call stacks; Phase38 symbol inventory coverage; reset entry/exit fingerprints; first-write events and earliest divergence; RNG, obstacle, path-job, scheduler and save/load fingerprints; full state diff and per-person diff; validity gates and explicit conclusion (CARRYOVER_SUPPORTED, REPEAT_PATH_DEFECT, LONG_RUN_EFFECT, NO_REPRODUCTION, or PARTIAL_UNVERIFIABLE).

No PASS may be issued from end-state hash alone.
