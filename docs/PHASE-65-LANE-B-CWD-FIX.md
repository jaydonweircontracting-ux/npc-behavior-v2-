# Phase65 Lane-B Chain Runner — Working-directory independence

## Correction

The runner previously invoked Phase63, Phase64 and the Phase65 contract gate through repository-relative paths while using `process.cwd()` as the child process working directory. That failed when launched from another directory.

The runner now derives its repository root from `fileURLToPath(import.meta.url)` and uses absolute child-script paths with that root as the child working directory. This applies to all three child stages (the former call sites around lines 37, 40 and 44).

## Verification

```bash
node --check scripts/phase65-lane-b-chain-runner.mjs
node scripts/phase65-lane-b-chain-runner.mjs --self-test
```

Run the self-test from the repository root and from an unrelated working directory using the absolute path to the runner. Both invocations must produce the same accepted/rejected result.

## Scope

Scripts and documentation only. The runner does not modify source evidence or runtime files.
