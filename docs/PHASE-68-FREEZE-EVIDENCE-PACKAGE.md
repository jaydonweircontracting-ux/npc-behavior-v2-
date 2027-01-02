# Phase68 — Freeze Accepted Evidence Package

## Purpose

After Phase67 returns `PHASE67_CHAIN_VERIFIED`, re-hash the exact ten evidence files it audited and create a final immutable package index containing each relative path, byte length and SHA-256. Any file changed after Phase67 fails the freeze. All evidence must be inside the declared package root.

## Run

```bash
node --check scripts/phase68-freeze-evidence-package.mjs
node scripts/phase68-freeze-evidence-package.mjs --self-test
node scripts/phase68-freeze-evidence-package.mjs \
  --phase67-report artifacts/lane-b-package/chain/phase67-evidence-decision-audit.json \
  --root artifacts/lane-b-package \
  --phase66-receipt artifacts/lane-b-package/chain/phase66-auditor-receipt.json \
  --phase44-input artifacts/lane-b-package/normalized/phase44-cross-build-runs.json \
  --phase44-report artifacts/lane-b-package/chain/phase44-first-divergence-owner.json \
  --phase45-input artifacts/lane-b-package/normalized/phase45-population-ledger-input.json \
  --phase45-report artifacts/lane-b-package/chain/phase45-population-ledger.json \
  --phase47-report artifacts/lane-b-package/chain/phase47-adapter.json \
  --phase46-report artifacts/lane-b-package/chain/phase46-causal-closure.json \
  --phase48-receipt artifacts/lane-b-package/chain/phase48-integration-receipt.json \
  --phase50-report artifacts/lane-b-package/chain/phase50-artifact-chain-validation.json \
  --phase51-report artifacts/lane-b-package/chain/phase51-policy-decision.json \
  --out artifacts/lane-b-package/chain/phase68-frozen-package-manifest.json
```

Accepted status: `EVIDENCE_PACKAGE_FROZEN`. This is an index of exact bytes, not a causal verdict. Preserve the original evidence files unchanged.

## Safety

The script is read-only with respect to all supplied evidence. It writes only the new manifest. It does not mutate runtime, execute simulations, change RNG/scheduler behavior, apply fixes, commit runtime changes or deploy.
