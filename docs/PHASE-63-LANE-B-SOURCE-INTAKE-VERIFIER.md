# Phase63 — Lane-B Source Intake Verifier

## Purpose

Verify the Lane-B package manifest against the original source files before any normalization or Phase44–51 processing. This is the first executable intake gate after Phase62's mapping specification. It recomputes byte length and SHA-256 from disk and fails closed on missing, unreadable, unsafe, or changed files.

## Manifest contract

`package-manifest.json` uses `schemaVersion: 1` and a non-empty `files` array. Each entry contains:

- `role`: one of the required roles `determinism`, `gate1169`, `extractor`; additional roles may be included for future evidence lanes.
- `path`: safe relative path under the supplied source root; no absolute paths or parent traversal.
- `bytes`: exact file byte length.
- `sha256`: lowercase 64-character SHA-256.
- `producer`, `capturedAt`, `evidenceClass`: non-empty provenance metadata.

The verifier requires each of the three Lane-B source roles exactly once and rejects duplicate normalized source paths. Additional roles are permitted, but every listed file must still pass the same containment, byte-count, SHA-256 and provenance checks. It does not infer timestamps, build IDs, seed, horizon, replicate IDs, or missing provenance. Those belong in the manifest and downstream normalized records.

## Run

```bash
node --check scripts/phase63-lane-b-intake-verifier.mjs
node scripts/phase63-lane-b-intake-verifier.mjs --self-test
node scripts/phase63-lane-b-intake-verifier.mjs --manifest artifacts/lane-b-package/package-manifest.json --root artifacts/lane-b-package/source --out artifacts/lane-b-package/chain/phase63-intake-report.json
```

## Status and safety

- `LANE_B_SOURCE_INTAKE_VERIFIED`: every manifest entry exists, is a regular file, matches exact byte length and SHA-256, has required metadata, and all required roles occur exactly once and source paths are unique (additional roles are permitted).
- `INTAKE_REJECTED`: at least one check failed. Do not normalize or pass the package downstream.

Read-only with respect to source files. It does not rewrite, rename, normalize, execute, or interpret evidence. It does not certify the evidence's semantic correctness, Phase44/45 completeness, owner attribution, population causality, or permission to modify runtime.
