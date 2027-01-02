# Phase57 — Runtime Change Authorization and Evidence Handoff

## Purpose
Phase57 creates a fail-closed, read-only handoff for one explicitly authorized bounded runtime change. It consumes the accepted Phase56 scanner/Phase55 receipt, the Phase54 bounded change-set gate, and a freshly captured pre-change runtime baseline.

## Required inputs
- Phase56 receipt with status `SCANNER_AND_PHASE55_VERIFICATION_ACCEPTED`.
- Phase54 gate with status `IMPLEMENTATION_CHANGESET_AUTHORIZED_FOR_SEPARATE_EXECUTION_REVIEW`.
- Baseline commit SHA, runtime SHA-256, build ID, capture timestamp and capture owner.
- Explicit owner authorization binding both gate receipts and the exact baseline.
- Exact change-set/proposal hashes, owner function, scope and permitted file inventory.
- Execution owner/environment, regression matrix, evidence destination, rollback owner/procedure and stop conditions.

## Run
```bash
node --check scripts/phase57-runtime-change-authorization-handoff.mjs
node scripts/phase57-runtime-change-authorization-handoff.mjs --self-test
node scripts/phase57-runtime-change-authorization-handoff.mjs --phase56-receipt artifacts/phase56-scanner-verification-receipt.json --phase54-gate artifacts/phase54-implementation-change-set-gate.json --baseline artifacts/phase57-baseline.json --authorization artifacts/phase57-runtime-change-authorization.json
```

## Safety boundary
A pass means the handoff is complete and bound to the supplied receipts and baseline. It is not permission for this verifier to execute commands, apply patches, mutate runtime, commit or deploy. The executor must re-check the exact baseline immediately before acting; any mismatch invalidates the handoff. Out-of-scope files, stale hashes, missing owner authorization or failed upstream receipts reject the handoff.

## Required executor evidence after a separately authorized change
Use Phase55 to validate before/after regression evidence, deterministic replay, RNG and scheduler invariants, service ordering, save/load equality, independent verification, changed-file hashes and rollback readiness. No evidence may be inferred from a successful authorization receipt alone.

The Phase54 receipt must expose its hash-bound `authorizedChangeSet` details. Phase57 compares the handoff's owner function, scope and permitted file list directly against those details; authorization cannot introduce a new scope.

Phase57 additionally requires a valid SHA-256 baseline entry for every authorized file and carries those hashes forward in `baselineBinding.fileSha256` for Phase58. Missing or malformed entries reject the handoff.
