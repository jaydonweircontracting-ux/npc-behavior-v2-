# Phase76 — Bounded Execution Permit and Freshness Gate

## Purpose

Verify a separate explicit authorization for one exact Phase75-reviewed patch. Bind the permit to the exact Phase73 manifest, Phase74 preflight, Phase75 review receipt, patch SHA-256, changed-file list, baseline commit/runtime/build identity, named executor, rollback owner and a short expiry window.

## Required authorization

The authorization JSON must include:
- Exact `phase73ManifestSha256`, `phase74ReceiptSha256`, and `phase75ReceiptSha256`.
- `decision: "AUTHORIZE_EXACT_PATCH_EXECUTION"`, `authorized: true`, named authorizer/role, timestamp, rationale.
- Exact `patchSha256` and `changedFiles[]` from Phase75.
- `expiresAt` and `maxAgeSeconds` (strictly positive and no more than 900 seconds).
- Named execution owner/environment, stop conditions, rollback owner and procedure.
- No embedded patch text, commands, or apply/commit/deploy instruction.

A fresh snapshot must capture the exact baseline commit, runtime hash, build ID, empty changed-file list, and hashes for every authorized target. The gate independently re-hashes those files on disk.

## Run

```bash
node --check scripts/phase76-bounded-execution-permit-gate.mjs
node scripts/phase76-bounded-execution-permit-gate.mjs --self-test
node scripts/phase76-bounded-execution-permit-gate.mjs \
  --phase73-manifest artifacts/phase73/bounded-repair-authorization-manifest.json \
  --phase74-receipt artifacts/phase74/preflight-receipt.json \
  --phase75-receipt artifacts/phase75/exact-patch-review-receipt.json \
  --authorization artifacts/phase76/execution-authorization.json \
  --snapshot artifacts/phase76/fresh-prewrite-snapshot.json \
  --repo-root . \
  --out artifacts/phase76/bounded-execution-permit.json
```

Accepted status: `BOUNDED_EXECUTION_PERMIT_READY`.

## Authority boundary

Phase76 emits a short-lived permit receipt only. It does not execute commands, apply a patch, mutate runtime, commit, merge or deploy. The eventual executor must revalidate the receipt, expiry, exact patch bytes and target hashes immediately before the first write, then stop on any changed input or failed regression/rollback condition.
