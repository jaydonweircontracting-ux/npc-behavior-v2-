# Phase65 — Lane-B chain runner

## Purpose
Provide one repeatable fail-closed command for the Phase63 immutable source intake and Phase64 explicit normalization stages. It does not replace either verifier and does not claim Phase44/45 acceptance.

## Command
```bash
node --check scripts/phase65-lane-b-chain-runner.mjs
node scripts/phase65-lane-b-chain-runner.mjs --self-test
npm run verify:lane-b -- --manifest artifacts/lane-b-package/package-manifest.json --root artifacts/lane-b-package/source --mapping artifacts/lane-b-package/mapping.json --out artifacts/lane-b-package/chain
```

## Gate sequence
1. Preflight requires each mandatory role (determinism, gate1169, extractor) exactly once and every manifest path unique.
2. Phase63 verifies source file existence, containment, exact byte lengths, SHA-256 and provenance metadata.
3. Phase64 applies explicit JSON Pointer mappings from only Phase63-verified and rehashed source files.
4. Phase65 normalized-evidence contract gate verifies exact output bytes, build/served identity, page-error/rejection state, three-way replicate alignment and unique replicate IDs.
5. The runner independently hashes the exact emitted Phase44/45 bytes and checks byte counts against the Phase64 report.
6. A receipt binds the manifest, mapping, Phase63 receipt, Phase64 report, Phase65 contract report and both normalized outputs by SHA-256.

Any failed stage stops the chain. The output directory must be disjoint from the immutable source root. Original source evidence is never modified.

## Status boundary
- `LANE_B_INTAKE_NORMALIZATION_AND_CONTRACT_COMPLETE` means Phase63 intake, Phase64 normalization and the Phase65 normalized-evidence contract all succeeded with byte-bound receipts.
- It does not mean Phase44 first-divergence/owner analysis passed, Phase45 lifecycle reconciliation passed, or Phase47/48/50/51 accepted.
- After this command, run the dedicated Phase44 and Phase45 auditors. Continue downstream only on their real accepted reports.

## Safety
No simulation is launched. Runtime, RNG, scheduler, save-state and gameplay are not touched. No missing evidence is synthesized. The receipt is not causal proof or permission to change runtime. Phase44 owner attribution and Phase45 population reconciliation remain independent downstream gates.

## Phase66 auditor handoff
After Phase65 returns `LANE_B_INTAKE_NORMALIZATION_AND_CONTRACT_COMPLETE`, run the gated auditors:

```bash
npm run verify:lane-b:auditors -- --phase65-report artifacts/lane-b-package/chain/phase65-normalized-evidence-report.json --phase44-input artifacts/lane-b-package/chain/phase44-input.json --phase45-input artifacts/lane-b-package/chain/phase45-input.json --out44 artifacts/lane-b-package/chain/phase44-first-divergence-owner.json --out45 artifacts/lane-b-package/chain/phase45-population-ledger.json --receipt artifacts/lane-b-package/chain/phase66-auditor-receipt.json
```

Only `PHASE44_45_AUDITORS_ACCEPTED` is a handoff to Phase47. A located divergence may still require owner review; acceptance of the Phase44 report is not permission to repair runtime.

## Phase67 decision audit, Phase68 freeze and Phase69 replay

After Phase66 has accepted both auditors and the Phase47/46/48/50/51 reports exist, run the exact chain audit:

```bash
npm run verify:lane-b:decision -- --phase66-receipt artifacts/lane-b-package/chain/phase66-auditor-receipt.json --phase44-input artifacts/lane-b-package/normalized/phase44-cross-build-runs.json --phase44-report artifacts/lane-b-package/chain/phase44-first-divergence-owner.json --phase45-input artifacts/lane-b-package/normalized/phase45-population-ledger-input.json --phase45-report artifacts/lane-b-package/chain/phase45-population-ledger.json --phase47-report artifacts/lane-b-package/chain/phase47-adapter.json --phase46-report artifacts/lane-b-package/chain/phase46-causal-closure.json --phase48-receipt artifacts/lane-b-package/chain/phase48-integration-receipt.json --phase50-report artifacts/lane-b-package/chain/phase50-artifact-chain-validation.json --phase51-report artifacts/lane-b-package/chain/phase51-policy-decision.json --out artifacts/lane-b-package/chain/phase67-evidence-decision-audit.json
```

Only `PHASE67_CHAIN_VERIFIED` can be frozen. Then run `npm run verify:lane-b:freeze -- --phase67-report ... --root artifacts/lane-b-package --phase66-receipt ...` with the ten exact evidence file arguments and `--out artifacts/lane-b-package/chain/phase68-frozen-package-manifest.json`. The Phase68 manifest is an index of exact bytes, not a causal verdict.

Finally, run `npm run verify:lane-b:replay -- --manifest artifacts/lane-b-package/chain/phase68-frozen-package-manifest.json --out artifacts/lane-b-package/chain/phase69-replay-report.json`. Replay must reproduce the frozen auditor and chain reports byte-for-byte from an isolated working directory. It does not re-create the original human review; Phase51 remains bound to the replayed Phase50/46 hashes and is independently re-audited.

No stage synthesizes missing source evidence or authorizes runtime changes, commits, deployment or automatic repair.

## Phase70–72 relocation and proposal-packet gates

After a frozen Phase68 package has reproduced through Phase69, use Phase70 to copy the immutable package to a new root without overwriting an existing destination. Then run Phase69 again against the relocated Phase68 manifest and compare both replay reports with Phase71. Finally, Phase72 may assemble a proposal packet only when the Phase71 equivalence report and Phase51/46/50 source hashes all agree.

```bash
npm run verify:lane-b:relocate -- --source-manifest <original-phase68-manifest> --destination <new-package-root> --out-manifest <new-package-root/phase68-relocated-manifest.json>
npm run verify:lane-b:replay -- --manifest <new-package-root/phase68-relocated-manifest.json> --out <new-package-root/phase69-relocated-replay.json>
npm run verify:lane-b:relocation-check -- --original <original-phase69-report> --relocated <new-package-root/phase69-relocated-replay.json> --out <new-package-root/phase71-relocation-equivalence.json>
npm run verify:lane-b:proposal-packet -- --phase71-report <new-package-root/phase71-relocation-equivalence.json> --phase51-report <phase51-decision> --phase46-report <phase46-closure> --phase50-report <phase50-chain-validation> --out <new-package-root/phase72-proposal-packet.json>
```

Phase72 produces a proposal packet only; it does not apply patches, modify runtime, commit, deploy, or establish causal correctness beyond the evidence gates it binds.

## Phase73–76 authorization and execution-boundary gates

The latest repository adds four further gates after the proposal-only Phase72 packet. Use the dedicated specifications and self-tests before any future patch execution:

- [Phase73 bounded repair authorization manifest](PHASE-73-BOUNDED-REPAIR-AUTHORIZATION-MANIFEST.md)
- [Phase74 explicit authorization preflight](PHASE-74-EXPLICIT-AUTHORIZATION-PREFLIGHT.md)
- [Phase75 exact patch identity review gate](PHASE-75-EXACT-PATCH-IDENTITY-REVIEW-GATE.md)
- [Phase76 bounded execution permit gate](PHASE-76-BOUNDED-EXECUTION-PERMIT-GATE.md)

Commands are exposed as `npm run verify:lane-b:authorization-manifest`, `npm run verify:lane-b:authorization-preflight`, `npm run verify:lane-b:patch-review`, and `npm run verify:lane-b:execution-permit`. Pass the exact required paths with npm's `--` argument separator as specified in each phase document. Phase76 issues only a bounded permit; this pipeline does not execute the patch, commit, merge or deploy it.

## Phase77–78 execution receipt and independent reproduction

The final verification steps are deliberately separate from execution. Phase77 audits the exact execution receipt, bounded permit and resulting file identities; Phase78 requires an independent clean-checkout reproduction with determinism and artifact hashes. See [Phase77](PHASE-77-EXECUTION-RECEIPT-AUDIT.md) and [Phase78](PHASE-78-INDEPENDENT-REPRODUCTION-GATE.md).

Commands are exposed as `npm run verify:lane-b:execution-receipt-audit` and `npm run verify:lane-b:independent-reproduction`. Pass the exact evidence paths described in each phase document. Neither gate performs a new simulation, applies a patch, commits, merges or deploys.

## Phase79–80 repair outcome and release-candidate gates

The next two gates monitor the result of any permitted repair and decide whether the candidate satisfies the complete release evidence contract. See [Phase79](PHASE-79-REPAIR-OUTCOME-MONITOR.md) and [Phase80](PHASE-80-RELEASE-CANDIDATE-GATE.md). Commands are exposed as `npm run verify:lane-b:repair-outcome-monitor` and `npm run verify:lane-b:release-candidate`. These remain evidence-only gates; neither executes or deploys a candidate.

## Phase81–89 deployment, drift, alert, recovery and release re-entry

The post-release monitoring chain is exposed through package commands and CI:

- Phase81 deployment receipt audit — `npm run verify:lane-b:deployment-receipt-audit`
- Phase82 live deployment drift watch — `npm run verify:lane-b:live-drift-watch`
- Phase83 drift incident evidence ledger — `npm run verify:lane-b:incident-ledger`
- Phase84 deduplicated human alert plan — `npm run verify:lane-b:drift-alert-policy`
- Phase85 alert delivery receipt audit — `npm run verify:lane-b:alert-delivery-audit`
- Phase86 recovery readiness gate — `npm run verify:lane-b:recovery-readiness`
- Phase87 recovery execution verifier — `npm run verify:lane-b:recovery-execution-verifier`
- Phase88 post-recovery stability — `npm run verify:lane-b:post-recovery-stability`
- Phase89 release re-entry gate — `npm run verify:lane-b:release-reentry`

## Phase90–92 production release verification and closure

- [Phase90 release execution verifier](PHASE-90-RELEASE-EXECUTION-VERIFIER.md) — `npm run verify:lane-b:release-execution`
- [Phase91 post-release stability monitor](PHASE-91-POST-RELEASE-STABILITY-MONITOR.md) — `npm run verify:lane-b:post-release-stability`
- [Phase92 operational closure gate](PHASE-92-OPERATIONAL-CLOSURE-GATE.md) — `npm run verify:lane-b:operational-closure`

All Phase81–92 tools consume supplied evidence. They do not initiate deployment, rollback, recovery, alert delivery, live polling or runtime mutation. Phase90 audits separately authorized release and served-production proof; Phase91 evaluates supplied immediate, short and extended observations; Phase92 prepares final operational closure review under a distinct authorization. Organizational sign-off remains human-owned.

## Phase93–96 final closure, archive and retention review

- Phase93 final operational closure receipt — `npm run verify:lane-b:final-closure-receipt`
- Phase94 evidence archive integrity audit — `npm run verify:lane-b:archive-integrity`
- Phase95 archive continuity audit — `npm run verify:lane-b:archive-continuity`
- Phase96 retention exception review — `npm run verify:lane-b:retention-exception-review`

These evidence gates validate supplied final sign-off, archive manifests, exact artifact hashes, append-only continuity and retention exceptions. They do not create, modify, delete, compact or retain archives; they do not grant organizational sign-off. Human authorization remains separate.

## Phase97–122 retention, recovery and renewal governance

- Phase97 retention compliance — `npm run verify:lane-b:retention-compliance`
- Phase98 archive custody — `npm run verify:lane-b:archive-custody`
- Phase99 archive restore drill — `npm run verify:lane-b:archive-restore-drill`
- Phase100 recovery readiness — `npm run verify:lane-b:recovery-readiness-final`
- Phase101 recovery execution review — `npm run verify:lane-b:recovery-execution-review`
- Phase102 recovery execution preflight — `npm run verify:lane-b:recovery-execution-preflight`
- Phase103 recovery handoff approval — `npm run verify:lane-b:recovery-handoff-approval`
- Phase104 recovery handoff package — `npm run verify:lane-b:recovery-handoff-package`
- Phase105 handoff custody audit — `npm run verify:lane-b:handoff-custody-audit`
- Phase106 handoff release readiness — `npm run verify:lane-b:handoff-release-readiness`
- Phase107 governance signoff — `npm run verify:lane-b:governance-signoff`
- Phase108 governance control audit — `npm run verify:lane-b:governance-control-audit`
- Phase109 governance evidence ledger — `npm run verify:lane-b:governance-evidence-ledger`
- Phase110 governance ledger seal — `npm run verify:lane-b:governance-ledger-seal`
- Phase111 retention manifest audit — `npm run verify:lane-b:governance-retention-manifest`
- Phase112 archive byte audit — `npm run verify:lane-b:archive-artifact-bytes`
- Phase113 cross-archive consistency — `npm run verify:lane-b:cross-archive-consistency`
- Phase114 archive rehearsal readiness — `npm run verify:lane-b:archive-rehearsal-readiness`
- Phase115 rehearsal evidence audit — `npm run verify:lane-b:rehearsal-evidence-audit`
- Phase116 governance closure review — `npm run verify:lane-b:governance-closure-review`
- Phase117 closure/retention continuity — `npm run verify:lane-b:closure-retention-continuity`
- Phase118 retention continuity checkpoint — `npm run verify:lane-b:retention-continuity-checkpoint`
- Phase119 retention renewal monitor — `npm run verify:lane-b:retention-renewal-monitor`
- Phase120 retention renewal handoff — `npm run verify:lane-b:retention-renewal-handoff`
- Phase121 renewal decision audit — `npm run verify:lane-b:renewal-decision-audit`
- Phase122 renewal governance review — `npm run verify:lane-b:renewal-governance-review`

These gates validate supplied renewal recommendations and independent governance reviews only. They do not renew, change retention policy, delete or mutate archives, or execute recovery.

## Phase123 renewal authorization packet

Phase123 audits the completeness and separation of a proposed renewal-authorization packet. It checks exact Phase122 review binding, distinct proposed signers, bounded renewal-only scope, pending status and disabled action flags. It does not grant authority or perform renewal. See [Phase123](PHASE-123-RENEWAL-AUTHORIZATION-PACKET.md) and run `npm run verify:lane-b:renewal-authorization-packet`.

## Phase124–125 human authorization and change-control review

- Phase124 human authorization boundary audit — `npm run verify:lane-b:authorization-boundary`
- Phase125 bounded change-control plan audit — `npm run verify:lane-b:change-control-plan`

These gates verify separately supplied human authorization and a bounded change-control/rollback/evidence-preservation plan. They do not grant execution authority or perform renewal, archive mutation, deletion, deployment or runtime changes.
