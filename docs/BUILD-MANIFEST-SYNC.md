# Build manifest synchronization

`development/build-manifest.json` carries the exact raw identity for the current game build. The build label, index Git blob SHA-1, factory Git blob SHA-1 and `labels` field must match the actual source files.

## Commands

After changing the runtime build label or `index.html`:

```bash
npm run sync:build-manifest
npm run verify:build-manifest
```

`sync:build-manifest` updates only `build`, `indexBlob`, `factoryBlob` and `labels`. It preserves `baseCommit`, the historical checks, acceptance notes and runtime-gate status; it does not claim that simulation or served-runtime acceptance has passed.

`verify:build-manifest` is read-only and exits non-zero when any identity field is stale or when the raw header, menu and `MY_BUILD` labels disagree. CI runs both the utility self-test and this read-only check whenever the index, factory, manifest or verification tools change.

## Scope

This is build identity bookkeeping, not runtime verification. A current manifest does not prove Pages is serving the same bytes, nor does it establish survival, determinism, performance, long-horizon or causal correctness. Those require their separate served and simulation evidence.
