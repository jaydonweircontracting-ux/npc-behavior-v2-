# Phase50 — Artifact Chain Validator

## Purpose
Independently validate the evidence chain Phase44 raw cross-build inputs/report → Phase45 raw population inputs/report → Phase47 adapted input → Phase46 closure report → Phase48 execution receipt. Phase50 does not rerun upstream phases and does not trust a report's self-declared status without checking its provenance.

## Command
\`\`\`bash
node scripts/phase50-artifact-chain-validator.mjs \
  --phase44-input artifacts/phase44-cross-build-runs.json \
  --phase44-report artifacts/phase44-first-divergence-owner.json \
  --phase45-input artifacts/phase45-population-ledger-input.json \
  --phase45-report artifacts/phase45-population-ledger.json \
  --phase47-report artifacts/phase47-adapted-input.json \
  --phase46-report artifacts/phase46-population-causal-closure.json \
  --phase48-receipt artifacts/phase48-integration-receipt.json \
  --out artifacts/phase50-artifact-chain-validation.json
\`\`\`

## Checks
- Recompute SHA-256 for all six source/report files and compare the four Phase48 source hashes, Phase47 adapter hash, and Phase46 report hash.
- Require Phase44 and Phase45 report shapes to contain three replicate comparisons/reports and raw inputs to contain the corresponding baseline, candidate, and ledger runs.
- Require Phase47 ADAPTER_READY, exactly three unique replicate IDs, matching upstream report statuses, and its no-invention/mixed-build contract flags.
- Require Phase48 to show a successful adapter gate and an invoked/completed Phase46; a blocked or incomplete receipt is rejected.
- Compare raw baseline/candidate/ledger and adapted/Phase46 replicate identities field-by-field (rawLabel, expectedBuild, servedBuild, servedBlob, expectedBlob) to detect swapped, stale, or substituted runs.
- Produce a durable JSON report with every check, failed finding, hashes and replicate-level alignment. Fail closed with exit code 2 on any failed check.

## Self-test
\`\`\`bash
node --check scripts/phase50-artifact-chain-validator.mjs
node scripts/phase50-artifact-chain-validator.mjs --self-test
\`\`\`
Self-tests cover a valid chain, substituted artifact hash, swapped Phase46 replicate identity, and a blocked Phase48 receipt.

## Interpretation and safety
ARTIFACT_CHAIN_VALIDATED means only that the supplied artifacts are hash-linked and replicate identities are continuous. It is not proof that the Phase46 causal interpretation is correct, that the runtime regression has been explained, or that a runtime patch is authorized. Read-only scripts/docs only; no runtime, RNG, scheduler, save-state, or gameplay mutations.