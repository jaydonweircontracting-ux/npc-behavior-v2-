# Phase58 — Pre-Execution Baseline Revalidation and Change-Set Drift Guard

## Purpose
Phase58 independently revalidates the exact baseline and authorized file inventory embedded in a Phase57 handoff immediately before a separately authorized runtime action. It is read-only and fail-closed.

## Required current snapshot
Capture a fresh JSON snapshot containing:
- `commitSha`: exact current checkout commit.
- `runtimeSha256`: SHA-256 of the runtime artifact (currently `index.html`).
- `buildId`: current build identity.
- `checkedAt` and `checkedBy`.
- `changedFiles`: working-tree changed-file inventory; must be empty for the baseline revalidation.
- `fileSha256`: current SHA-256 for every file listed in Phase57's authorized change-set.

Phase57 must carry `baselineBinding.fileSha256` for each authorized file. If any entry is absent or malformed, Phase58 rejects.

## Run
```bash
node --check scripts/phase58-pre-execution-drift-guard.mjs
node scripts/phase58-pre-execution-drift-guard.mjs --self-test
node scripts/phase58-pre-execution-drift-guard.mjs --handoff artifacts/phase57-runtime-change-authorization-handoff.json --current-snapshot artifacts/phase58-current-snapshot.json
```

## Rejection conditions
- Phase57 handoff not accepted or source hashes invalid.
- Commit, runtime hash or build identity differs from the baseline.
- Working tree contains any changed file.
- Any authorized file hash is missing, malformed or changed.
- Authorized scope contract is incomplete.

## Safety boundary
A clean receipt is point-in-time evidence only. It does not execute, authorize, apply, commit or deploy a change. The executor must re-run this guard immediately before action and stop on any subsequent drift. Any mismatch requires a fresh baseline and a new Phase57 handoff.
