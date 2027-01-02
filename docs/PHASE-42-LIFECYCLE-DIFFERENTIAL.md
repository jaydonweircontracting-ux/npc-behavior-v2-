# Phase42 — Lifecycle Differential

Status: tooling/specification only. No runtime behavior changed.

## Triggering evidence

Phase38 extraction from #1168 reported:
- `resetTransientNavigationCaches` at index offset 5585, with only discovered caller `loadGame` near 12138.
- `priceCache` near 2477, `oreTileCache` near 1965, and `eventSeq` near 3016 as NO_RESET suspects.
- The original extractor misses symbols declared in comma-separated declarators.

The reset helper's existence is not evidence that New Game or internal repeat calls it. The listed suspects are investigation targets, not confirmed leaks. Phase38 is being corrected to discover multiple declarators, but its output remains heuristic and requires manual callgraph review.

## Phase42 purpose

Compare lifecycle order and transient fingerprints across all five Phase39 arms:
F, R0, R10, R10-sham and R10-reset-control. This phase locates the earliest reproducible reset/lifecycle mismatch. It does not claim a cause or modify runtime code.

## Required run schema

Each arm has at least three run objects. Each run contains:
- `identity`: `rawLabel`, `expectedBuild`, `servedBuild`, `servedBlob`, `expectedBlob`
- `pageErrors: []`, `unhandledRejections: []`
- `lifecycleEvents`: ordered records `{type, sequence, minute, caller, resetFunction, worldGeneration}`
- `fingerprints`: records `{symbol, checkpoint, digest, generation, ownerScope}`; checkpoints include `beforeTickOne` and, for internal reset arms, `postReset`
- `firstWrites`: records `{symbol, sequence, operation, beforeDigest, afterDigest, generation, caller, minute}`
- state hash and full state/person diffs from Phase39

Lifecycle types:
- `resetEnter`, `resetExit`
- `worldConstructEnter`, `worldConstructExit`
- `firstSimulationTick`

F, R10-sham are clean-context controls and need not emit internal reset hooks. R0, R10 and R10-reset-control must emit both reset hooks. For reset arms, reset exit must precede world construction; world construction exit must precede first tick.

## Differential rules

1. Pin exact raw/menu/runtime/manifest build and served blob; reject identity mismatch.
2. Require three replicates in every arm and all lifecycle hooks.
3. Compare each arm's pre-tick fingerprints against fresh-control pre-tick fingerprints. For internal reset arms also compare post-reset fingerprints against the fresh baseline.
4. Compare first-write signatures against the corresponding fresh replicate. Report missing writes and differing before/after digests or generation.
5. Preserve sequence, symbol, caller and owner scope; do not normalize away generation differences.
6. Report all mismatches, sorted by replicate and event sequence. A repeated mismatch across at least three independent replicates is stronger evidence, but remains a candidate until the writer and reset callgraph are verified.

Interpretation:
- R0 differs from F: repeat-path/lifecycle issue is plausible without long-run accumulation.
- R0 matches F while R10 differs: long-run accumulation becomes a stronger candidate.
- R10 differs while R10-reset-control matches F: normal constructor likely clears state the internal repeat path leaves behind; identify exact symbol before any fix.
- R10-sham differs like R10: investigate long-run/world effects rather than assuming in-process reset leakage.
- All arms match fingerprints but state diverges: inspect deterministic simulation event order and actor/world mutations instead of broad cache clearing.

## Run

```bash
node --check scripts/phase42-lifecycle-differential.mjs
node scripts/phase42-lifecycle-differential.mjs --self-test
node scripts/phase42-lifecycle-differential.mjs --input artifacts/phase39-reset-control-experiment.json
```

A mismatch returns exit code 2 for attention; incomplete evidence returns `PARTIAL_UNVERIFIABLE`. No mismatch means only `LIFECYCLE_MATCH_NO_CAUSAL_CLAIM`, never a certification.

## Safety

Read-only. No runtime file edits, no cache clearing, no RNG draws, no scheduler changes, no pathfinding, no world mutation. Any repair must be a separately reviewed, minimal change after the exact stale symbol, owner, write site and missing lifecycle reset are proven.
