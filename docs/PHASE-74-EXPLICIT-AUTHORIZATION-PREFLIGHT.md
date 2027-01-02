# Phase74 — Explicit Authorization and Final Preflight

## Purpose

Verify a human approval against the exact Phase73 manifest SHA-256 and confirm that the repository still matches the approved baseline. This closes the gap between a proposal package and a separately authorized execution handoff.

## Inputs

- Phase73 manifest with status `BOUNDED_REPAIR_CHANGESET_READY_FOR_HUMAN_AUTHORIZATION`.
- Human authorization JSON binding the exact Phase73 manifest hash, baseline commit/runtime/build identity, owner function, exact permitted file list, rationale, authorizer, execution owner/environment, evidence destination, rollback owner/procedure and stop conditions.
- Fresh current snapshot with commit/runtime/build identity, changed-file list and hashes for every permitted file.
- The clean checkout path for an independent on-disk hash check.

## Run

```bash
node --check scripts/phase74-explicit-authorization-preflight.mjs
node scripts/phase74-explicit-authorization-preflight.mjs --self-test
node scripts/phase74-explicit-authorization-preflight.mjs \
  --phase73-manifest artifacts/phase73/bounded-repair-authorization-manifest.json \
  --authorization artifacts/phase74/human-authorization.json \
  --current-snapshot artifacts/phase74/current-snapshot.json \
  --repo-root . \
  --out artifacts/phase74/preflight-receipt.json
```

Accepted status: `BOUNDED_EXECUTION_PREFLIGHT_ACCEPTED`. Any stale manifest hash, missing approval, expanded file list, changed commit/runtime/build identity, modified authorized file or unapproved working-tree change rejects the handoff.

## Authority boundary

Phase74 is a read-only authorization and preflight receipt. It does not execute commands, apply patches, modify runtime, commit, merge or deploy. The receipt expires on any subsequent change. A separate executor must revalidate immediately before any action, and must stay within the exact Phase73 allowlist and regression/rollback contract.
