# Phase 37 — Reset completeness audit

Status: specification only. No runtime source or reset implementation is changed here.

## Incident framing

Muse reports that #1166 fresh A/B runs are byte-identical except savedAt, but an internal repeat after +10 years diverges across 347 people (Kate alive in one run, dead/frozen in the other). RNG restoration is reported and no simulation Math.random usage was found. Reset carryover is a leading hypothesis, not yet a proven cause.

## Inventory scope

Commander must enumerate every mutable module-, factory-, world-, run-, and actor-scoped object that can survive between runs: Map, Set, WeakMap, arrays, plain objects, numeric counters, cached closures, queues, singleton references, generation/revision values and pending callbacks.

| Family | Known/suspected symbols or structures | Required proof |
|---|---|---|
| Path validation | pathValidationMemo; exact-position and segment memo; hit/miss counters | Entries cleared, counters reset, generation key canonical |
| Obstacle geometry | obstacle grid/buckets; obstacleGridGeneration; blocked-cell stamps | Grid rebuilt/cleared; generation and digest canonical |
| Path jobs | pending/in-flight queues; retry lists; job IDs; sequence/tie-break counters | Queues empty; IDs reset; no callback from prior run |
| Candidate search | branch-bound frontier/index; version/revision caches | Contents and revisions reset; diagnostics reset |
| Food/supply search | water-target Maps; source indexes/revisions; actor target WeakMaps | Clear/rebuild; no references to old actors or world |
| Scheduler | due-event heap; cohort cursor; deferred jobs; event sequence | Canonical queue digest, due time and tie-break sequence |
| RNG | all streams, draw counters, seed derivation, cached random choices | Every stream restored; next-draw fingerprints equal |
| Serialization | staging buffers; post-load normalization; pending callbacks | Empty staging; transient caches reconstructed deterministically |
| Profiling | sampled accumulators, call counters, trace rings, reserve-min state | Per-run reset; diagnostics cannot affect simulation decisions |
| World lifecycle | object registries, generation counters, singleton/world references | Fresh world scope; old-world references severed |

This list is not exhaustive. Search source for all module-level/factory-level mutable declarations and all writes, not only known cache names.

## Evidence table required for every symbol

Record symbol, declaration line, owning scope, all mutation sites, invalidation sites, reset function and exact callsite, reset ordering, whether contents/revisions/counters/references are cleared, simulation influence, and a before/after probe. A missing reset callsite is an explicit failure, not an assumption.

## Lifecycle call graph

Trace New Game, real year-skip probe, factory probe, internal repeat, save/load and +1/+10/+100 entry points. Prove the internal repeat calls the same complete reset path as a fresh run, before world construction, path jobs, scheduled events or the first simulation tick.

## Three-run capture contract

Capture fresh A, fresh B and post-long-run repeat C with identical served build/blob, raw label, seed, horizon, runtime and probe order. Include initial/final full-state hashes, every RNG stream state/counter, obstacle generation and digest, memo/cache sizes and content digests, path-job queue length/next ID, scheduler digest/sequence/next due time, and first differing mutation/event. Exclude savedAt only; do not exclude caches unless proven decision-irrelevant.

## Acceptance

- Exhaustive static inventory with code locations and all write/reset sites.
- Every mutable cache, memo, generation counter and queue has a proven reset.
- A/B/C initial fingerprints match, including obstacle and path-work state.
- No old-world actor reference, pending path job or scheduled callback survives.
- RNG next-draw fingerprints match.
- Two independent fresh runs and two post-long-run repeats produce identical complete state/hashes.
- Kate alive/dead/frozen divergence is reproduced and causally explained or eliminated by matching repeat evidence.
- Served raw label/build/blob match; pageErrors and unhandledRejections are empty.
- Missing inventory or runtime capture yields PARTIAL_UNVERIFIABLE, never PASS.

## Commander action order

1. Static inventory and lifecycle call graph only.
2. Add temporary diagnostics without changing simulation semantics.
3. Reproduce fresh-A/B versus internal-repeat discrepancy.
4. Identify earliest stale cache/job/generation state.
5. Make the smallest reset-only correction.
6. Repeat the same-seed +10-year test twice after long-run reset.
