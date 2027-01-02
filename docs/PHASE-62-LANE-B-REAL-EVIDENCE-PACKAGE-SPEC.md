# Phase62 — Lane-B Real Evidence Package Specification

## Purpose and boundary

Define a lossless, auditable package that reuses existing Lane-B evidence (determinism captures, build-1169 gate outputs, and reset-inventory extractor output) and maps only supported fields into the Phase50/51 chain. This is a package specification, not an assertion that the Lane-B files are present, complete, or accepted. No source artifact is rewritten and no missing field is synthesized.

**Current repository inventory:** the tracked tree contains the Phase29 determinism localizer and Phase38 reset-inventory extractor, plus Phase44–51 validators/adapters. It does not contain a tracked `artifacts/` evidence bundle or the named Lane-B raw run captures. Therefore the actual Lane-B artifact filenames, byte hashes, and contents remain an external handoff requirement until Muse supplies the files or their exact local paths and hashes.

## Package layout

Keep original evidence byte-for-byte under one package root. A recommended layout is:

```text
artifacts/lane-b-package/
  package-manifest.json
  source/
    determinism/
    gates-1169/
    extractor/
  normalized/
    phase44-cross-build-runs.json
    phase44-first-divergence-owner.json
    phase45-population-ledger-input.json
    phase45-population-ledger.json
  chain/
    phase47-adapted-input.json
    phase46-population-causal-closure.json
    phase48-integration-receipt.json
    phase50-artifact-chain-validation.json
    phase51-population-regression-decision.json
```

The package manifest records each original file's relative path, byte length, SHA-256, producer/tool version, capture timestamp, source build, seed, horizon, replicate ID (when applicable), and evidence class. Hash originals before normalization. Normalized outputs must retain a source-file/hash pointer for every populated field.

## Evidence-to-chain mapping

| Existing Lane-B evidence | Supported source fields | Phase50/51 destination | Mapping rule |
|---|---|---|---|
| Determinism localizer output (Phase29) | `overall`, `build`, `hashes.runA/runB`, `declaredDiffs.peopleDiff/fieldDiff`, `snapshotComparison`, `source.servedIndexBlob` | Phase44 raw cross-build input and/or report, then Phase50 source-hash chain | Use as determinism corroboration only. Preserve NOT_RUN/FAIL. A PASS is valid only under Phase29's own complete snapshot/hash/diff rule. Do not convert it into population-ledger reconciliation or owner attribution. |
| Build-1169 gate outputs | Exact gate name, raw output JSON, run identity, expected/served build and blob, page errors, rejections, seed, horizon, scenario hash, replicate ID, timestamps | Phase44 baseline/candidate run records and Phase45 raw run records | Include only fields actually present in the raw gate output. Each baseline/candidate/ledger run needs matching seed, horizon, scenario and build/blob identity. A summary line alone is not a raw run record. |
| Phase38 reset-inventory extractor output | `status=STATIC_CANDIDATES_ONLY`, source path, symbol, declarationLine, kinds, writes, resets, resetCoverage, review | Phase44 owner-attribution candidate input only | Treat every row as a heuristic review lead. It cannot set `owner.reviewed=true`, `writeSitesVerified=true`, or establish a causal owner. Attach independent callgraph/reviewer evidence before Phase47/48 can accept it. |
| Phase44 cross-build raw input + report | Baseline/candidate runs and three comparisons, including first divergence and owner attribution | Phase50 `phase44-input` and `phase44-report` | Preserve all original identity and per-replicate evidence. Exactly three aligned replicates are required by Phase47/50. |
| Phase45 raw population input + report | Three raw lifecycle ledgers and three reconciled ledger reports | Phase50 `phase45-input` and `phase45-report` | Raw events need person IDs and sequence/type data; report status must be `POPULATION_LEDGER_RECONCILED`. Determinism hashes do not substitute for lifecycle events. |
| Phase47 adapter, Phase46 closure, Phase48 receipt | Adapter identities, person-impact IDs, owner evidence, closure finding, source hashes and execution receipt | Phase50 and Phase51 | Preserve exact files and recompute hashes. Phase50 validates provenance/alignment; Phase51 applies policy. Neither gate creates missing raw evidence. |

## Required Phase50 inputs and binding

Phase50 consumes seven paths:

- `--phase44-input`: normalized baseline/candidate cross-build run input.
- `--phase44-report`: report with exactly three comparisons and supported owner attribution.
- `--phase45-input`: normalized raw population ledger input with exactly three runs.
- `--phase45-report`: report with exactly three reconciled ledger reports.
- `--phase47-report`: adapter output, `ADAPTER_READY`, three unique aligned replicates.
- `--phase46-report`: causal-closure output with three aligned replicate records and no identity failures.
- `--phase48-receipt`: receipt binding all four Phase44/45 files, the Phase47 report, and Phase46 report by SHA-256.

The Phase50 validator currently checks the receipt's four source hashes, adapter hash, Phase46 hash, statuses, and replicate identity continuity. The normalized Phase44/45 files must retain the identity keys expected by Phase50: `rawLabel`, `expectedBuild`, `servedBuild`, `servedBlob`, and `expectedBlob`.

Phase51 then consumes the Phase50 report and the exact Phase46 report. A candidate-only Phase46 result remains `INVESTIGATION_REQUIRED_CANDIDATE_ONLY`; a repeated owner path without complete explicit human policy review remains `OWNER_PATH_CONFIRMED_REVIEW_REQUIRED`. Only a fully bound, named human approval can produce `APPROVED_REPAIR_PROPOSAL_READY`, which authorizes proposal preparation only.

## Explicit gaps — do not paper over

1. **Lane-B source inventory gap:** no Lane-B raw evidence files are tracked in this repository snapshot. Muse must provide exact paths, sizes, SHA-256 values and unmodified source files. Until then their existence/content is NOT VERIFIED.
2. **Determinism-to-population gap:** Phase29 provides hash/snapshot/diff evidence, not Phase45 population lifecycle events, per-person impact IDs, or a causal write owner.
3. **1169 run-identity gap:** gate summary text is insufficient unless the underlying raw JSON carries all five identity fields, clean page-error/rejection arrays, seed, horizon, scenario hash and replicate IDs for baseline/candidate/ledger runs.
4. **Three-replicate gap:** Phase47/50 require three complete aligned replicates. One successful 1169 run or one determinism pair cannot be expanded into three.
5. **Extractor review gap:** Phase38 is explicitly heuristic and outputs `MANUAL_CALLGRAPH_REQUIRED`. It does not prove reset completeness, owner attribution, reviewed write sites, or causality.
6. **Lifecycle/ledger gap:** per-person lifecycle events, duplicate/contradictory event audit, reconciliation status and person-impact IDs must be present in raw Phase45 evidence; they cannot be inferred from a state hash.
7. **Receipt/hash gap:** a Phase48 receipt must be generated from the exact package inputs. A hand-authored receipt or copied hash is not a substitute.
8. **Policy gap:** no runtime repair is authorized by a determinism PASS, a 1169 gate PASS, an extractor row, Phase50 validation, or a Phase51 candidate/owner-path state. Phase51's explicit human review remains separate.

## Acceptance checklist

- [ ] Preserve originals byte-for-byte; record and independently recompute SHA-256.
- [ ] Identify every source by exact path, producer, build, capture time and replicate.
- [ ] Confirm all baseline/candidate/ledger metadata match within each replicate.
- [ ] Build three complete Phase44 comparisons and three raw Phase45 lifecycle runs; do not duplicate a run to fill a slot.
- [ ] Attach independent owner/callgraph review for each claimed write site.
- [ ] Run Phase47 and require `ADAPTER_READY`; run Phase48 and preserve its receipt.
- [ ] Run Phase50 and require `ARTIFACT_CHAIN_VALIDATED`.
- [ ] Run Phase51 without inventing human review; report its actual decision state.
- [ ] Keep all missing evidence explicitly NOT PRESENT / NOT RUN / NOT VERIFIED.

## Commands after the raw inputs are staged

```bash
node scripts/phase29-determinism-localizer.mjs --report <determinism-orchestrator-report.json> --out artifacts/lane-b-package/normalized/determinism-localization.json
node scripts/phase38-reset-inventory-extractor.mjs --source index.html --out artifacts/lane-b-package/normalized/reset-inventory.json

node scripts/phase47-population-regression-evidence-adapter.mjs \
  --phase44-input artifacts/lane-b-package/normalized/phase44-cross-build-runs.json \
  --phase44-report artifacts/lane-b-package/normalized/phase44-first-divergence-owner.json \
  --phase45-input artifacts/lane-b-package/normalized/phase45-population-ledger-input.json \
  --phase45-report artifacts/lane-b-package/normalized/phase45-population-ledger.json \
  --out artifacts/lane-b-package/chain/phase47-adapted-input.json

node scripts/phase48-population-closure-integration-gate.mjs \
  --phase44-input artifacts/lane-b-package/normalized/phase44-cross-build-runs.json \
  --phase44-report artifacts/lane-b-package/normalized/phase44-first-divergence-owner.json \
  --phase45-input artifacts/lane-b-package/normalized/phase45-population-ledger-input.json \
  --phase45-report artifacts/lane-b-package/normalized/phase45-population-ledger.json \
  --adapter-out artifacts/lane-b-package/chain/phase47-adapted-input.json \
  --phase46-out artifacts/lane-b-package/chain/phase46-population-causal-closure.json \
  --receipt artifacts/lane-b-package/chain/phase48-integration-receipt.json

node scripts/phase50-artifact-chain-validator.mjs \
  --phase44-input artifacts/lane-b-package/normalized/phase44-cross-build-runs.json \
  --phase44-report artifacts/lane-b-package/normalized/phase44-first-divergence-owner.json \
  --phase45-input artifacts/lane-b-package/normalized/phase45-population-ledger-input.json \
  --phase45-report artifacts/lane-b-package/normalized/phase45-population-ledger.json \
  --phase47-report artifacts/lane-b-package/chain/phase47-adapted-input.json \
  --phase46-report artifacts/lane-b-package/chain/phase46-population-causal-closure.json \
  --phase48-receipt artifacts/lane-b-package/chain/phase48-integration-receipt.json \
  --out artifacts/lane-b-package/chain/phase50-artifact-chain-validation.json

node scripts/phase51-population-regression-decision-gate.mjs \
  --phase50-report artifacts/lane-b-package/chain/phase50-artifact-chain-validation.json \
  --phase46-report artifacts/lane-b-package/chain/phase46-population-causal-closure.json \
  --out artifacts/lane-b-package/chain/phase51-population-regression-decision.json
```

The first two commands are provenance/diagnostic capture only. Phase47/48/50/51 commands must not be run until their required raw evidence exists. Phase48 may invoke Phase46 only after Phase47's hard gate passes. This document does not authorize a simulation, runtime change, commit of evidence artifacts, or deployment.
