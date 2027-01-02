# Phase43 — Reset Callgraph Auditor

Phase43 maps whether the actual lifecycle entrypoints reach each suspect symbol's reset function. It is an evidence-contract checker, not a source-code callgraph generator and not proof that reset effects are sufficient.

## Targets

Start with:
- `priceCache` (Phase38 declaration near #1168 index offset 2477)
- `oreTileCache` (near 1965)
- `eventSeq` (near 3016)
- `resetTransientNavigationCaches` (near 5585; reported only discovered caller: `loadGame` near 12138)

The offsets are historical evidence and must be re-grounded against the exact current index blob before line-based claims. Do not assume these symbols share an owner or reset function.

## Required evidence

For every mutable symbol, provide:
- exact owner scope;
- complete, manually verified write sites;
- every reset function that writes/clears it;
- for each entrypoint `newGame`, `internalRepeat`, `loadGame`: entry function, reset function, ordered call path, observed run ID and explicit reachable true/false;
- raw/served identity and zero page errors/unhandled rejections.

A path is accepted only when `reachable: true`, the named reset function appears in the callPath, the entry function and run ID are present, and the observation is marked true. Explicit false is reported as a callgraph gap; missing proof is PARTIAL_UNVERIFIABLE.

## Run

```bash
node --check scripts/phase43-reset-callgraph-auditor.mjs
node scripts/phase43-reset-callgraph-auditor.mjs --self-test
node scripts/phase43-reset-callgraph-auditor.mjs --input artifacts/reset-callgraph-evidence.json
```

## Interpretation

- `RESET_CALLGRAPH_GAP_CONFIRMED`: at least one lifecycle entrypoint is explicitly proven not to reach the reset function.
- `RESET_CALLGRAPH_REACHABILITY_MAPPED`: all three entrypoints are observed reaching the reset function for every reviewed symbol.
- `PARTIAL_UNVERIFIABLE`: a path, write site, owner, or identity field is missing.
- `IDENTITY_REJECTED`: build/blob or browser-error gate fails.

Even mapped reachability does not prove that every mutable field is reset or that its post-reset value is correct. Phase41 fingerprints and Phase42 lifecycle differential remain mandatory. No runtime changes are made.
