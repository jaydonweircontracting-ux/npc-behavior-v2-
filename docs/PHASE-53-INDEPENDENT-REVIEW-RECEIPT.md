# Phase53 — Independent Review Receipt Gate

## Purpose
Phase53 verifies a human review receipt for the exact Phase52 proposal package. It checks the Phase52 report hash, proposal hash, reviewer identity, review decision and independent evidence file hashes.

## Run
```bash
node scripts/phase53-independent-review-receipt.mjs \
  --phase52-report artifacts/phase52-repair-proposal-contract.json \
  --proposal artifacts/phase52-repair-proposal.json \
  --review artifacts/phase53-independent-review.json \
  --out artifacts/phase53-independent-review-receipt.json
```

## Receipt contract
The review JSON must provide:
- `decision`: `ACCEPT_FOR_IMPLEMENTATION_PLANNING` or `REQUEST_CHANGES`
- `reviewer`, `reviewerRole`, `reviewedAt`, `rationale`
- `phase52ReportSha256` and `proposalSha256` for the exact input bytes
- `independentEvidence`: one or more entries with `path`, `sha256`, `description`, and `verified: true`

The verifier reads each evidence file and checks its actual SHA-256. If the proposal declares an author, the reviewer must be a different named identity.

## Authority boundary
A passing receipt produces `INDEPENDENT_REVIEW_ACCEPTED_PLANNING_ONLY`. It authorizes planning the implementation review only. It does not authorize runtime edits, patch generation/application, RNG or scheduler changes, commits or deployment. Those require a separate explicit authorization.
