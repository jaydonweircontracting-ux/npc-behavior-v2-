# Evidence Status Precedence Audit — Phase26–Phase48

Audited phase scripts for the failure mode where incomplete sample counts or missing ancillary evidence suppress a mismatch already visible in available evidence. The audit distinguishes a real masking defect from intentionally fail-closed evidence completeness.

## Confirmed masking defects corrected

| Phase | Defect | Correction |
|---|---|---|
| 32 | Snapshot metadata omission returned INCOMPLETE before exposing changed state paths. | Identity-incomparable A/B metadata is IDENTITY_REJECTED; otherwise available state diffs report DIVERGED before missing ancillary fields. |
| 40 | Missing arms/replicates or incomplete inventory masked an already captured first-write mismatch. | Identity rejection first, then TRANSIENT_MISMATCH_CANDIDATE, then PARTIAL_UNVERIFIABLE. |
| 41 | A dirty post-reset/before-tick fingerprint was reduced to UNPROVEN/PARTIAL. | Explicit RESET_FINGERPRINT_MISMATCH_CANDIDATE precedes generic coverage gaps; identity rejection remains first. |
| 42 | Comparisons ran only when every arm had three replicates; short arms erased all comparisons. | Compare every available matched F-vs-arm replicate safely; confirmed mismatch outranks missing arms/replicates. Identity rejection outranks mismatch. |
| 44 | One or more captured first divergences were hidden by the three-replicate minimum. | Compare available pairs; report first-divergence candidate despite short replicate count when cross-build metadata is valid. Identity rejection remains first. |
| 45 | A reconciled/contradictory per-run ledger finding could be hidden by fewer than three runs. | Evaluate every supplied run; identity rejection first, then POPULATION_LEDGER_MISMATCH, then missing-replicate partial status. |

## Reviewed; no same masking defect found in inspected logic

- Phase26 evidence auditor: explicit FAIL checks outrank PARTIAL_UNVERIFIABLE; absent checks remain NOT_RUN. The Phase26 differential recorder only records inputs and has no result-precedence classifier; the Phase26 headless orchestrator is an execution harness, not a differential status auditor.
- Phase29 determinism localizer: changed snapshots are FAIL; absent snapshots remain NOT_RUN.
- Phase30 mutation trace: TRACE_MAPPED is retained when a changed path has writer evidence; unresolved writers are explicitly PARTIAL_TRACE.
- Phase31 reserve ledger: invalid balances are FAIL; missing required evidence is NOT_RUN/INCOMPLETE.
- Phase33 causal event correlator: identity gates causal output; observed mutation/RNG/scheduler/serialization correlations are preserved independently of reserve-ledger completeness.
- Phase34 replay fixture: missing replay fields correctly block fixture readiness; it does not claim a differential pass.
- Phase35 regression closure: any failed closure gate keeps the defect open and preserves the failed checks.
- Phase36 horizon matrix: world-health failure is only certified when the required matrix is complete; otherwise partial status is correct.
- Phase37 regression sentry: observed regressions outrank missing metrics.
- Phase38 reset inventory extractor: extraction completeness is a prerequisite, not a differential finding.
- Phase39 experiment protocol: documentation only; no result classifier.
- Phase43 reset callgraph auditor: IDENTITY_REJECTED then RESET_CALLGRAPH_GAP_CONFIRMED then PARTIAL_UNVERIFIABLE (already corrected).
- Phase46 population causal closure: population event candidate outranks partial evidence; repeated confirmation still requires three valid identities, ledgers and reviewed owners.
- Phase47 adapter: identity rejection and lifecycle conflict outrank generic partial status; incomplete alignment is correctly partial.

## Scope and limitations
This is a source-logic review of phase scripts present in `scripts/` at audit time, not a claim that Muse/Node executed the self-tests. No runtime file was modified. Run all corrected self-tests under Node and record each result before relying on reports.
