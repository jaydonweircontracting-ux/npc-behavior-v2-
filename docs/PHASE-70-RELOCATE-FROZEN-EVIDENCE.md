# Phase70 — Relocate Frozen Evidence Package

## Purpose

Copy a Phase68-frozen evidence package into a separate directory without changing any source bytes. The new package receives a destination-rooted Phase68-compatible manifest, allowing Phase69 to replay the same evidence after relocation.

## Run

```bash
node --check scripts/phase70-relocate-frozen-evidence.mjs
node scripts/phase70-relocate-frozen-evidence.mjs --self-test
node scripts/phase70-relocate-frozen-evidence.mjs \
  --source-manifest artifacts/lane-b-package/chain/phase68-frozen-package-manifest.json \
  --destination artifacts/lane-b-package-relocated \
  --out-manifest artifacts/lane-b-package-relocated/chain/phase68-relocated-manifest.json
```

Accepted status: `EVIDENCE_PACKAGE_RELOCATED`. The script verifies the source Phase67 report and all ten evidence files, rejects unsafe paths and source/destination overlap, copies exact bytes, re-hashes each destination file, and writes a new manifest whose root is the destination.

Run Phase69 against the relocated manifest to prove that replay is independent of the original package location.

## Safety

The source package is never modified. The destination must be disjoint and new files are created exclusively; collisions are rejected rather than overwritten. No runtime mutation, simulation, RNG/scheduler change, repair or deployment is authorized.
