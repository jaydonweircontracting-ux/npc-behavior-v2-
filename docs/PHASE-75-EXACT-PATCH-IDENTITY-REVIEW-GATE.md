# Phase75 — Exact Patch Identity, Review and Execution Boundary

## Purpose

Bind one exact patch byte stream to the Phase73 bounded change-set manifest and Phase74 accepted preflight. Independently parse the patch's changed-file headers, verify its SHA-256, require a complete independent review checklist, and re-hash every changed target against the Phase73 baseline.

## Inputs

- Accepted Phase73 manifest: `BOUNDED_REPAIR_CHANGESET_READY_FOR_HUMAN_AUTHORIZATION`.
- Accepted Phase74 preflight receipt: `BOUNDED_EXECUTION_PREFLIGHT_ACCEPTED`, bound to the exact Phase73 manifest hash.
- The proposed patch file, not yet applied.
- Patch review metadata binding the exact Phase73 hash, Phase74 receipt hash, patch hash, changed-file list, reviewer, decision, timestamp, rationale and six completed review checks.
- The repository checkout used for baseline re-hashing.

## Run

```bash
node --check scripts/phase75-exact-patch-identity-review-gate.mjs
node scripts/phase75-exact-patch-identity-review-gate.mjs --self-test
node scripts/phase75-exact-patch-identity-review-gate.mjs \
  --phase73-manifest artifacts/phase73/bounded-repair-authorization-manifest.json \
  --phase74-receipt artifacts/phase74/preflight-receipt.json \
  --patch artifacts/phase75/proposed-repair.patch \
  --metadata artifacts/phase75/patch-review.json \
  --repo-root . \
  --out artifacts/phase75/exact-patch-review-receipt.json
```

## Required review metadata

- `phase73ManifestSha256`, `phase74ReceiptSha256`, `patchSha256`.
- `changedFiles[]`, exactly matching parsed patch headers and contained in the Phase73 allowlist.
- `reviewDecision: "APPROVE_EXACT_PATCH"`, reviewer, reviewedAt and rationale.
- `reviewChecklist` with all true: `exactPatchReviewed`, `allowlistReviewed`, `behaviorReviewed`, `regressionPlanReviewed`, `rollbackReviewed`, `noOutOfScopeChanges`.

Accepted status: `EXACT_PATCH_REVIEW_BOUND`.

## Authority boundary

Phase75 verifies identity, scope, baseline and review only. It does not apply a patch, execute regression commands, write runtime files, commit, merge or deploy. Any changed input or checkout invalidates the receipt. A future execution controller must independently revalidate Phase73/74/75 bindings and stop conditions immediately before any write.
