# Phase69 — Replay Frozen Evidence from an Independent Working Directory

## Purpose

Verify the Phase68 frozen manifest, then replay the read-only evidence chain while deliberately setting each child process working directory to an isolated temporary directory rather than the repository root. Every child script is resolved as a sibling of this module via `import.meta.url`.

## Run

```bash
node --check scripts/phase69-replay-frozen-evidence.mjs
node scripts/phase69-replay-frozen-evidence.mjs --self-test
node scripts/phase69-replay-frozen-evidence.mjs \
  --manifest artifacts/lane-b-package/chain/phase68-frozen-package-manifest.json \
  --out artifacts/lane-b-package/chain/phase69-independent-replay.json
```

The runner:
1. Re-hashes Phase67 and all ten Phase68 manifest entries, checking byte lengths, paths and package-root containment.
2. Re-runs Phase44 and Phase45 and requires byte-identical reports.
3. Re-runs the Phase48 integration runner, which re-executes Phase47 and Phase46; both reports must be byte-identical to the frozen originals.
4. Re-runs Phase50 and requires byte-identical output.
5. Re-runs Phase67 using the replayed reports and receipt, requiring `PHASE67_CHAIN_VERIFIED`.
6. Re-binds the frozen Phase51 decision to the replayed Phase50 and Phase46 hashes.

The Phase51 human-review input is not part of the Phase68 package. Phase69 therefore does not fabricate or re-execute that review. It checks the existing Phase51 report's hash bindings and decision consistency through Phase67.

Accepted status: `PHASE69_REPLAY_REPRODUCED`. Any changed bytes, rejected report or provenance mismatch produces `PHASE69_REPLAY_MISMATCH`.

## CWD correction

Phase48 and Phase66 now resolve their child scripts relative to their own module files rather than the process working directory. Phase69 also invokes every sibling script by absolute module-relative path and deliberately runs children from a temporary cwd. This directly exercises the former cwd failure mode.

## Safety

All replay steps are read-only against frozen evidence and runtime. Temporary reports are created under the OS temporary directory and removed after the final Phase69 report is written. No simulation, runtime edit, RNG/scheduler change, automatic repair, commit or deployment is authorized.
