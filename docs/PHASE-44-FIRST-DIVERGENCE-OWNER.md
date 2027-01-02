# Phase44 — First Divergence Owner Attribution

Status: scripts/docs only. No runtime modifications.

## Trigger

Muse reports:
- #1169 +1 year: alive 7, deaths 0, reserve 2099, intervals 1943.
- #1169 +10 years: alive 7, deaths 2, births 3.
- #1162 +10 years: alive 14, deaths 1, births 9.

This is a meaningful regression signal, not proof that pruning caused it. Phase44 compares #1162 and #1169 using matched seed, horizon and scenario, then locates the earliest captured divergence. Three independent replicates per build are required.

## Source-grounded cautions

Current main index blob at authoring time: `90b3e5b15d1f1359dbfa4bf79de919fd3ae86e1b`. The current source's `resetTransientNavigationCaches` comment explicitly says it preserves `priceCache` (smoothed market prices are serialized simulation state) and `eventSeq` (monotonic event IDs are state, not disposable caches). Therefore these two names must not be automatically classified as omitted transient resets. Verify actual current declarations and writers before drawing conclusions.

The source has `pruneUnreachableResources()` near line 5362 and calls it during world setup near line 3108. Its name concerns resource reachability. It is not evidence that NPC population records are being pruned. Separate this from any population/death/reproduction gate and inspect the exact caller and state effects.

## Input contract

Top-level:
- `baseline`, `candidate`: each has `build`, `seed`, `horizonMinutes`, `scenarioHash`, and `runs` (at least three)
- `inventory`: reviewed symbol/owner records
- optional `regressionContext`: summary metrics and run IDs

Each run:
- `identity`: `rawLabel`, `expectedBuild`, `servedBuild`, `servedBlob`, `expectedBlob`
- `pageErrors: []`, `unhandledRejections: []`
- `events`: ordered records `{minute,type,actorId,symbol,operation,sequence,beforeDigest,afterDigest,caller,ownerFunction}`
- `state`: comparable full-state projection, including people identities, alive/dead status, birth/death ledger, resources, family/reproduction gates and pruning/removal counters

## Comparison rules

1. Validate identity separately for every replicate and require exact expected raw label, served build and blob, with zero page errors/rejections.
2. Require same seed, horizon and scenario hash across builds; verify each side's run identity matches its declared build. Different builds are expected.
3. Compare event streams in their recorded order. Report the first missing or differing event, including minute, actor, symbol, operation, sequence and digests.
4. If event streams match, compare sorted full-state projection keys and report the first differing field.
5. Attribute only when event symbol/caller/ownerFunction maps to a reviewed inventory entry with verified write sites and an explicit owner scope. Multiple matches remain ambiguous.
6. Aggregate signatures across three replicates. A repeated mismatch is stronger evidence, not proof of causation.
7. Do not call a population delta "pruning" unless the first divergence explicitly identifies a removal/prune operation or a reviewed owner path that performs it.

## Important owner hypotheses to keep separate

- Resource reachability pruning: `pruneUnreachableResources` and its world-setup caller.
- NPC population changes: birth, death, migration/immigration, population capacity and any explicit people-array removal.
- Cache or event state: only after declaration, owner and write/reset effects are verified.
- Deterministic event ordering: compare event sequence, caller and RNG/scheduler evidence; do not change RNG to force matching hashes.

## Run

```bash
node --check scripts/phase44-first-divergence-owner.mjs
node scripts/phase44-first-divergence-owner.mjs --self-test
node scripts/phase44-first-divergence-owner.mjs --input artifacts/phase44-cross-build-runs.json
```

A report with a located mismatch exits 2 so the regression remains visible for investigation. No mismatch in captured data is not a global correctness certification. Missing evidence, identity mismatch, or unmatched run conditions produce `PARTIAL_UNVERIFIABLE`.

## Handoff

Muse should provide three matched #1162/#1169 replicates with first-event traces and full-state projections. Include birth/death events, `people` array membership deltas, reproduction gate counters, `pruneUnreachableResources` calls, and all callsites that can add/remove people. Use Phase38 inventory and manual owner review. No runtime fix until a first divergence and exact owner are identified.
