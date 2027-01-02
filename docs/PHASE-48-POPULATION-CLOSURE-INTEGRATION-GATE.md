# Phase48 — Population Closure Integration Gate

## Purpose
Run Phase47 and invoke Phase46 only when the Phase47 output is complete, provenance-consistent, and explicitly `ADAPTER_READY`. Write a durable receipt with SHA-256 hashes of all four source inputs, the adapter report, and the Phase46 report.

## Command
```bash
node scripts/phase48-population-closure-integration-gate.mjs \
  --phase44-input artifacts/phase44-cross-build-runs.json \
  --phase44-report artifacts/phase44-first-divergence-owner.json \
  --phase45-input artifacts/phase45-population-ledger-input.json \
  --phase45-report artifacts/phase45-population-ledger.json \
  --adapter-out artifacts/phase47-adapted-input.json \
  --phase46-out artifacts/phase46-population-causal-closure.json \
  --receipt artifacts/phase48-integration-receipt.json
```

## Hard gate
1. Hash each source input before running the adapter.
2. Run Phase47 with the exact supplied raw inputs and reports.
3. Read the generated adapter report; do not trust the process exit code alone.
4. Require `ADAPTER_READY`, exactly three replicates, complete candidate identity fields, matching raw/expected/served build and blob identity, empty page errors/rejections, reconciled ledgers, reviewed owner write sites, and explicit per-person impact IDs.
5. If any condition fails, write `PHASE46_BLOCKED_ADAPTER_NOT_READY` and do not spawn Phase46.
6. Only after all checks pass, invoke Phase46 and preserve its exit code, report status, stdout/stderr tail and report hash.

## Receipt statuses
- `PHASE46_BLOCKED_ADAPTER_NOT_READY`: Phase46 was not invoked.
- `PHASE46_CONFIRMED_PATH_REVIEW_REQUIRED`: Phase46 confirms a repeated owner path; this is not permission to patch runtime.
- `PHASE46_COMPLETED_REVIEW_REQUIRED`: Phase46 returned a readable candidate, partial, or no-path result; inspect its report and evidence completeness.
- `PHASE46_EXECUTION_OR_EVIDENCE_FAILURE`: Phase46 failed to execute or produce a valid completion.

## Self-test
```bash
node --check scripts/phase48-population-closure-integration-gate.mjs
node scripts/phase48-population-closure-integration-gate.mjs --self-test
```

## Safety
Read-only orchestration. No runtime, RNG, scheduler, save-state, or gameplay mutations. A confirmed owner path still requires human policy review before any runtime repair.


## Working-directory independence

Phase47 and Phase46 child scripts are resolved as sibling files of this runner using `import.meta.url`. The integration gate no longer assumes the caller's current working directory is the repository root.
