# Phase52 — Repair Proposal Contract and Scope Verifier

## Purpose
Phase52 validates a proposed repair package against an approved Phase51 decision and the exact Phase50/Phase46 evidence files. It is read-only: it does not edit runtime, create patches, commit, deploy, or apply changes.

## Run
```bash
node scripts/phase52-repair-proposal-contract.mjs \
  --phase51-report artifacts/phase51-population-regression-decision.json \
  --phase50-report artifacts/phase50-artifact-chain-validation.json \
  --phase46-report artifacts/phase46-population-causal-closure.json \
  --proposal artifacts/phase52-repair-proposal.json \
  --out artifacts/phase52-repair-proposal-contract.json
```

## Required proposal fields
- `proposalId`, `title`
- `phase51DecisionSha256`, `phase50ReportSha256`, `phase46ReportSha256` matching the exact input bytes
- `scope` exactly equal to the approved Phase51 scope
- `ownerFunction` naming the single reviewed owner function
- `permittedFiles` as unique, exact repository-relative paths (no globs, traversal, absolute paths or empty segments)
- `expectedBehavior`
- `changePlan.description` and `changePlan.files`, with every file inside `permittedFiles`
- At least one regression test with an ID, reproducible command and expected result
- `independentVerification` with reviewer role, method and required evidence
- `rollbackPlan`

## Fail-closed checks
Phase51 must be `APPROVED_REPAIR_PROPOSAL_READY`, explicitly authorize proposal preparation, and bind the exact Phase50/Phase46 report hashes. Phase50 must be `ARTIFACT_CHAIN_VALIDATED` with every check passing, and its Phase46 source hash must match the supplied Phase46 report. Phase51's individual gate checks (including its human-review check) must all pass. Phase46 must still show the repeated owner-path confirmation with complete owner evidence in all three replicates. Proposal scope must exactly match Phase51's approved scope. Execution payloads and apply/commit/deploy flags are rejected.

## Authority boundary
A passing result is `PROPOSAL_CONTRACT_READY_FOR_HUMAN_REVIEW`, not permission to implement. It authorizes independent review of the proposal package only. Runtime mutation, RNG or scheduler changes, patch generation/application, commit and deployment remain prohibited pending separate explicit authorization and verification.
