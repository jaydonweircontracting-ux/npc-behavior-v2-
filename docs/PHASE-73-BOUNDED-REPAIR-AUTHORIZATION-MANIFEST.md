# Phase73 — Bounded Repair Change-Set and Rollback Manifest

## Purpose

Convert a Phase72-approved repair proposal into a precise, hash-bound change-set manifest. This phase does not authorize implementation. It establishes the exact owner path, maximum file allowlist, current baseline, regression matrix, independent verification plan, rollback owner/procedure and stop conditions that a separate human authorization must review.

## Inputs

- Phase72 packet with status `REPAIR_PROPOSAL_PACKET_READY`.
- A bounded proposal JSON bound to the exact Phase72 packet SHA-256 and the Phase51/46/50 source hashes.
- A baseline JSON containing commit SHA, runtime SHA-256, build ID, capture time/owner and SHA-256 for every permitted file.
- A clean checkout supplied through `--repo-root`; Phase73 re-hashes the actual files and rejects symlink/path escapes or any mismatch.

## Run

```bash
node --check scripts/phase73-bounded-repair-authorization-manifest.mjs
node scripts/phase73-bounded-repair-authorization-manifest.mjs --self-test
node scripts/phase73-bounded-repair-authorization-manifest.mjs \
  --phase72-packet artifacts/lane-b-package-relocated/chain/phase72-proposal-packet.json \
  --proposal artifacts/phase73/bounded-repair-proposal.json \
  --baseline artifacts/phase73/baseline.json \
  --repo-root . \
  --out artifacts/phase73/bounded-repair-authorization-manifest.json
```

Accepted status: `BOUNDED_REPAIR_CHANGESET_READY_FOR_HUMAN_AUTHORIZATION`. The exact allowlist is limited to five files. Every file must have a baseline hash and match the current checkout. At least two before/after regression cases, an independent verification plan, rollback proof and three explicit stop conditions are required.

## Required proposal fields

The proposal must include:
- `phase72PacketSha256`, and matching Phase51/46/50 source hashes.
- `scope` identical to the Phase72 approved scope.
- `ownerFunction`, `ownerPathReference`, and `ownerPathRationale`.
- `permittedFiles`, `description`, and `expectedBehavior`.
- `regressionTests[]` with IDs, before/after commands, expected outcomes and baseline artifacts.
- `independentVerification` with reviewer role, method and required evidence.
- `rollback` with named owner, procedure, verification, restore commit SHA and baseline runtime hash.
- `stopConditions[]` and `evidenceDestination`.

## Authority boundary

Phase73 produces a proposal and authorization manifest only. It does not apply patches, execute regression commands, change runtime files, commit, merge, deploy, or alter RNG/scheduler state. A separate explicit human authorization must bind the exact Phase73 manifest hash before any later execution gate may consider implementation.


The rollback `restoreCommitSha` must equal the captured baseline commit SHA, and `baselineRuntimeSha256` must equal the captured baseline runtime hash. This prevents a rollback plan from silently pointing at a different recovery point.
