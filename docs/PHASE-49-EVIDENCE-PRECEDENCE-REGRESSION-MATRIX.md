# Phase49 — Evidence Precedence Regression Matrix

## Purpose
Run Node syntax checks and each phase script's built-in self-test in one deterministic, fail-closed matrix. This is the execution companion to the Phase32–48 source-logic precedence audit.

## Command
```bash
node --check scripts/phase49-evidence-precedence-regression-matrix.mjs
node scripts/phase49-evidence-precedence-regression-matrix.mjs --self-test
node scripts/phase49-evidence-precedence-regression-matrix.mjs --out artifacts/phase49-evidence-precedence-matrix.json
```

## Coverage
The matrix covers Phase26, 29–38, and 40–48. Phase39 is a documented experiment protocol rather than an executable phase script. For each executable phase script, it records source SHA-256, Node syntax exit code, self-test exit code, bounded stdout/stderr, and a per-script pass result.

## Pass rule
A script passes only when both `node --check` and `--self-test` exit 0 and neither process reports a spawn error. A syntax failure prevents its self-test from running. Any failure makes the overall matrix `PHASE_SCRIPT_MATRIX_FAILED` with exit code 2. No missing or skipped test is counted as a pass.

## Safety
The matrix invokes only syntax checks and self-tests. It does not launch the game, alter runtime files, consume simulation RNG, change scheduler cadence, or mutate gameplay.
