# Phase47 — Population Regression Evidence Adapter

## Purpose
Convert the **raw Phase44 cross-build input + Phase44 report** and **raw Phase45 population-ledger input + Phase45 report** into a Phase46-compatible JSON input. The adapter is deliberately read-only: it does not infer causal ownership, repair missing fields, or alter runtime behavior.

## Inputs
```bash
node scripts/phase47-population-regression-evidence-adapter.mjs \
  --phase44-input artifacts/phase44-cross-build-runs.json \
  --phase44-report artifacts/phase44-first-divergence-owner.json \
  --phase45-input artifacts/phase45-population-ledger-input.json \
  --phase45-report artifacts/phase45-population-ledger.json \
  --out artifacts/phase46-adapted-input.json
```
The raw inputs are required because the Phase44/45 reports do not retain every per-run identity field and raw lifecycle event. Reports alone are insufficient to reconstruct provenance safely.

## Alignment and output contract
- Candidate-side Phase44 replicate N aligns only with Phase45 raw run N, Phase45 report N, and Phase44 comparison N.
- Three complete aligned replicates are mandatory.
- The candidate build must differ from the baseline build; seed, horizon, and scenario hash must match.
- Baseline, candidate, and ledger runs must independently pass raw label, expected build, served build, served blob, expected blob, empty page-error, and empty unhandled-rejection checks. Candidate and ledger run replicate IDs must match when both are present.
- Candidate and ledger run identities must match exactly. Mixed build/blob evidence is rejected.
- The single reviewed Phase44 owner candidate is copied only when present; ambiguity is not resolved by guessing.
- Divergence person IDs are preserved from `personId` and `personIds`; every ID must also appear in that replicate's raw lifecycle ledger. Missing or unlinked IDs are explicit errors.
- Duplicate same-type lifecycle events and contradictory terminal events for one person are rejected.
- Phase45 ledger status and anomaly object are carried without reinterpretation.

## Statuses
- `ADAPTER_READY`: exactly three aligned replicates and all provenance/lifecycle/ledger gates pass. Output is suitable as a Phase46 input.
- `IDENTITY_REJECTED`: candidate/ledger identity mismatch or mixed build evidence.
- `LIFECYCLE_EVENT_CONFLICT`: duplicate or contradictory lifecycle events.
- `PARTIAL_UNVERIFIABLE`: missing inputs/replicates, unaligned evidence, missing person IDs, or unreconciled ledgers.

## Required checks
```bash
node --check scripts/phase47-population-regression-evidence-adapter.mjs
node scripts/phase47-population-regression-evidence-adapter.mjs --self-test
node scripts/phase46-population-causal-closure.mjs --input artifacts/phase46-adapted-input.json
```
Run Phase46 only when Phase47 returns `ADAPTER_READY`. Preserve the Phase47 report alongside Phase46 output. A Phase46 finding remains a causal-path candidate, not proof the behavior is unintended; policy review is still required before any runtime repair.

## Safety
Scripts/docs only. No `index.html`, scheduler, RNG, save-state, or gameplay changes. Missing evidence never becomes a passing default.
