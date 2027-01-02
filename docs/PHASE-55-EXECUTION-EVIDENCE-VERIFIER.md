# Phase55 — Execution Evidence and Runtime Change Verifier

## Purpose
Read-only verification of a completed, separately authorized bounded runtime change. It checks Phase54 authorization and exact upstream artifact hashes, baseline and post-change identities, changed-file inventory, before/after regression evidence, deterministic replay, runtime safety invariants, independent review and rollback readiness. It never runs supplied commands, applies patches, commits or deploys.

## Inputs
Provide JSON artifacts for the Phase54 gate, Phase53 review, Phase52 contract, proposal, change-set, authorization, pre-change baseline, post-change inventory, execution evidence and rollback record.

## Required evidence
- Exact Phase54 success status and upstream artifact hashes.
- Baseline and after commit/runtime SHA-256/build identity.
- Post-change changed-file inventory entirely contained in the authorized file list, with no undeclared files, plus a valid SHA-256 for every changed file.
- For every Phase54 regression test: before and after exit code zero, evidence hashes and matching baseline SHA-256.
- Two deterministic replay state hashes that match.
- Explicit unchanged RNG consumption, scheduler cadence and service ordering, plus exact save/load round-trip.
- Independent reviewer identity/method and acceptance.
- Rollback commit, procedure and executable verification command.

## Run
```bash
node --check scripts/phase55-execution-evidence-verifier.mjs
node scripts/phase55-execution-evidence-verifier.mjs --self-test
node scripts/phase55-execution-evidence-verifier.mjs --phase54-report artifacts/phase54-implementation-change-set-gate.json --phase53-report artifacts/phase53-independent-review-receipt.json --phase52-report artifacts/phase52-repair-proposal-contract.json --proposal artifacts/phase52-repair-proposal.json --change-set artifacts/phase54-implementation-change-set.json --authorization artifacts/phase54-implementation-authorization.json --baseline artifacts/phase55-baseline.json --after artifacts/phase55-after.json --evidence artifacts/phase55-execution-evidence.json --rollback artifacts/phase55-rollback.json
```

A pass means only that supplied evidence is complete and consistent. It is not a deployment, runtime acceptance or permission for further mutation. A rejection is fail-closed.
