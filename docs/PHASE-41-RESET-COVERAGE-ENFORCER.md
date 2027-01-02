# Phase 41 — Reset Coverage Enforcer

Phase41 compares the reviewed Phase38 inventory with explicit runtime reset evidence. It does not edit runtime code and does not infer reset correctness from a symbol name appearing near a function named reset.

## Required input contract

### Phase38 inventory

Use the extractor output, then enrich every symbol row with:
- `reviewed: true`
- `ownerScope`: exact owning IIFE/module/closure/world scope
- `writeSitesVerified: true`
- `resetCallsite`: exact function and source line/call path
- complete `writes` list, including indirect/alias writes discovered during manual review

A heuristic row without this review is not eligible for coverage.

### Runtime evidence

Provide a JSON object with:
- `identity`: `rawLabel`, `expectedBuild`, `servedBuild`, `servedBlob`, `expectedBlob`
- `pageErrors: []`
- `unhandledRejections: []`
- `symbols`: keyed by exact inventory symbol, each containing:
  - `preResetFingerprint`
  - `postResetFingerprint`
  - `beforeTickOneFingerprint`
  - `expectedEmptyFingerprint`
  - `resetExitObserved: true`
  - `firstTickObserved: true`

Fingerprints must be stable, read-only digests of the symbol's meaningful transient contents plus generation/revision and object-identity token where applicable. WeakMap contents must be instrumented at mutation points; do not serialize WeakMap internals.

## Enforcement

Run:
- `node --check scripts/phase41-reset-coverage-enforcer.mjs`
- `node scripts/phase41-reset-coverage-enforcer.mjs --self-test`
- `node scripts/phase41-reset-coverage-enforcer.mjs --inventory artifacts/phase38-reset-inventory.json --evidence artifacts/reset-runtime-evidence.json`

A symbol is covered only if:
1. Its declaration and all write sites were manually reviewed.
2. Its owner scope and reset callsite are explicit.
3. Reset exit and first simulation tick were observed.
4. Post-reset and pre-tick fingerprints both match the declared clean baseline.
5. Raw/served build/blob identity matches and browser errors are empty.

Missing evidence, dirty pre-tick fingerprints, duplicates or unreviewed symbols yield `PARTIAL_UNVERIFIABLE`. Identity failures yield `IDENTITY_REJECTED`.

Even `RESET_COVERAGE_PROVEN_FOR_REVIEWED_INVENTORY` is deliberately scoped: the tool cannot prove the Phase38 inventory itself is exhaustive. Commander must separately search destructuring, closure captures, aliases, global registries, object properties, indirect mutations, event listeners, pending promises and external WeakMaps. Keep the Phase39 five-arm experiment and first-divergence trace as the causal test; passing reset coverage alone does not prove the Kate divergence is fixed.

No runtime reset behavior, simulation cadence, RNG, scheduling, needs, pathfinding or save schema is changed by this tool.
