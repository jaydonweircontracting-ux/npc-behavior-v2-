# Phase62 — Lane-B evidence package mapping to Phase50/51

## Purpose
Create a fail-closed inventory of the existing lane-B evidence classes (determinism localization, BUILD #1169 gate evidence, and Phase38 reset-inventory extraction) and map only explicitly observed fields to the Phase50 artifact-chain and Phase51 decision-gate requirements.

This phase is **not** a Phase50 chain validator, Phase51 policy decision, causal proof, or permission to change runtime. It does not manufacture Phase44/45/46/47/48 artifacts from aggregate summaries.

## Command
```bash
node --check scripts/phase62-lane-b-evidence-package.mjs
node scripts/phase62-lane-b-evidence-package.mjs --self-test
node scripts/phase62-lane-b-evidence-package.mjs --package artifacts/lane-b-evidence-package.json --out artifacts/phase62-lane-b-evidence-package.json
```

## Source classes and permitted use

| Source class | Fields it can support when actually present | It cannot establish |
|---|---|---|
| Phase29 determinism localization | run A/B hashes, peopleDiff, fieldDiff, snapshot availability/equality, source build/blob identity | Three raw Phase44 baseline/candidate replicates, first-divergence comparisons, Phase45 population events, Phase46 owner closure |
| BUILD #1169 gate evidence | Explicitly recorded expected/served build identity, served blob, alive/deaths/births/hutless, exact ticks, save/load diff | Per-replicate Phase44/45 raw records, reconciled lifecycle ledgers, owner attribution, Phase47/46 reports, Phase48 receipt |
| Phase38 reset inventory | Static symbol candidates, declarations, writes, reset references, heuristic review status | Complete callgraph, exhaustive write ownership, reset completeness, reviewed owner sites |

The gate source schema is deliberately represented as explicit observed paths, not assumed field names in a source artifact. If the actual artifact uses different paths, record those exact paths in the package. Do not alias, rename, infer, or transform them into stronger claims.

## Phase50/51 mapping

Every claim must contain:
- `target`: one exact target path from the script's required target list.
- `artifactId`: one declared source artifact ID.
- `sourcePath`: exact field path present in that artifact's `observedFields`.
- `status: "OBSERVED"`: only when the field is actually present and reviewable.

Every artifact must declare `id`, `kind` (`determinism`, `gates1169`, or `resetInventory`), repository-relative `path`, SHA-256, `verified: true`, and `observedFields`. The validator recalculates file hashes; a declared hash is not accepted on its own.

Required Phase50 targets:
- Phase44 raw baseline runs and candidate runs.
- Phase44 comparison report.
- Phase45 raw population runs and reconciled report.
- Phase47 adapter report.
- Phase46 closure report.
- Phase48 receipt source hashes, adapter receipt and Phase46 receipt.

Required Phase51 targets:
- Phase46 status.
- Exact Phase50 report SHA-256.
- Exact Phase46 report SHA-256.

## Explicit gaps (expected at this stage)

1. **GAP-P44-RAW:** determinism snapshots are not raw baseline/candidate run records with three aligned replicate identities.
2. **GAP-P44-REPORT:** equal hashes do not supply first-divergence comparisons or owner attribution.
3. **GAP-P45-RAW:** aggregate population counts are not raw population lifecycle ledgers with person IDs and event sequences.
4. **GAP-P45-REPORT:** no three reconciled population-ledger reports are implied by a gate pass.
5. **GAP-P47:** Phase47 adapter output and exact hash are still required.
6. **GAP-P46:** Phase46 closure, owner records and three aligned replicates are still required.
7. **GAP-P48:** the receipt binding all Phase44/45/47/46 source hashes and statuses is still required.
8. **GAP-P51-REVIEW:** Phase51 requires a separate explicit human policy review bound to exact Phase50/46 hashes, with reviewer, timestamp, rationale, scope and rollback plan.
9. **GAP-EXTRACTOR-CALLGRAPH:** Phase38 is heuristic static discovery only; it cannot certify owner or reset completeness.

The report retains these gaps and lists uncovered target paths. A source-class minimum-field check passing does not close any Phase50/51 target unless an exact hash-bound claim is present.

## Output and stop rules
- `LANE_B_PACKAGE_INCOMPLETE` is the expected result while required Phase44–48 evidence is absent.
- `LANE_B_PACKAGE_COMPLETE_FOR_PHASE50_51_REVIEW` means only that every listed target has an explicit hash-bound observation. It does not mean Phase50 or Phase51 passed.
- Missing paths, missing files, hash mismatches and ungrounded claims fail closed.
- No missing field becomes zero, empty, true, or a pass.
- The script never constructs Phase50 input files, invokes Phase50/51, launches simulations, edits runtime, commits runtime, or deploys.

## Safety
Scripts/docs only. Runtime, RNG, scheduler, save-state and gameplay are untouched.
