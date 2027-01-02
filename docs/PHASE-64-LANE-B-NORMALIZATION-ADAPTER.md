# Phase64 — Lane-B Normalization Adapter

## Purpose and hard boundary

Convert verified Lane-B source JSON into the exact raw-input envelopes consumed by Phase44 and Phase45. The adapter uses explicit JSON Pointer mappings supplied by Muse. It does not guess source keys, synthesize missing values, infer build identity, create replicates, or certify semantic correctness.

The adapter requires a Phase63 `LANE_B_SOURCE_INTAKE_VERIFIED` receipt. It rechecks every referenced source file's SHA-256 and byte length immediately before parsing, preventing a stale intake receipt from authorizing changed evidence.

## Mapping file

`mapping.json` has `schemaVersion: 1` and two mapping objects. Each destination field maps to one exact source file and JSON Pointer:

```json
{
  "schemaVersion": 1,
  "phase44": {
    "baseline": { "file": "determinism/cross-build.json", "pointer": "/baseline" },
    "candidate": { "file": "determinism/cross-build.json", "pointer": "/candidate" },
    "inventory": { "file": "extractor/reset-inventory.json", "pointer": "/symbols" }
  },
  "phase45": {
    "runs": { "file": "gates-1169/population-ledgers.json", "pointer": "/runs" }
  }
}
```

Every mapped file must appear in the Phase63 manifest and have a matching VERIFIED intake entry. JSON Pointer follows RFC 6901 escaping (`~1` for slash and `~0` for tilde). The adapter records the source path, hash, pointer and byte length for each output field. Phase64 also binds the exact serialized Phase44/45 output byte lengths and SHA-256 hashes into its report for Phase65 to recheck.

## Required output shape

Phase44 input must contain:
- `baseline` and `candidate`, each with `build`, `seed`, `horizonMinutes`, `scenarioHash`, and exactly three `runs`.
- `inventory` as an array. The Phase38 extractor's actual output array is `symbols`; its rows are `MANUAL_CALLGRAPH_REQUIRED` candidates and remain unreviewed. Do not map them as verified owner records or promote them to `reviewed: true`.

Phase45 input must contain exactly three `runs`, each with the complete identity, initial/final person sets, and population events required by the Phase45 auditor. Phase64 checks the run count; Phase45 performs the actual identity and lifecycle reconciliation.

## Run

```bash
node --check scripts/phase64-lane-b-normalization-adapter.mjs
node scripts/phase64-lane-b-normalization-adapter.mjs --self-test
node scripts/phase64-lane-b-normalization-adapter.mjs \
  --mapping artifacts/lane-b-package/mapping.json \
  --intake artifacts/lane-b-package/chain/phase63-intake-report.json \
  --manifest artifacts/lane-b-package/package-manifest.json \
  --root artifacts/lane-b-package/source \
  --out44 artifacts/lane-b-package/normalized/phase44-cross-build-runs.json \
  --out45 artifacts/lane-b-package/normalized/phase45-population-ledger-input.json \
  --report artifacts/lane-b-package/chain/phase64-normalization-report.json
```

After `NORMALIZED_READY`, run Phase44 and Phase45 auditors on the two outputs. Continue to Phase47/48/50/51 only when their actual gates accept. A normalized envelope is not a passed evidence chain.

## Status and safety

- `NORMALIZED_READY`: every explicit mapping resolved from a verified, unchanged source; required envelope fields and three-run counts are present.
- `NORMALIZATION_REJECTED`: missing source, stale hash, missing pointer, invalid schema, mismatched metadata or incomplete replicate envelope. Do not use outputs downstream.

Original evidence files are never modified. No simulation, runtime mutation, owner attribution, causal conclusion, repair or deployment is authorized.
