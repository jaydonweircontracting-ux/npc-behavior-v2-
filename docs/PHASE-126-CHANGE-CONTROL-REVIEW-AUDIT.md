# Phase126 — Independent Change-Control Review Audit

## Purpose
Verify the independent Phase125 plan review and preserve explicit non-execution boundaries for the Phase129 evidence-chain audit.

## Inputs
- Clean Phase125 plan report and exact source-plan SHA-256.
- Review record bound to the same plan, authorization, packet, policy, and bounded scope.
- Two distinct independent reviewers, separate from plan owners.
- Explicit `executionAuthorized=false`, `executionEnabled=false`, and `executionInvoked=false` fields in the review record.
- No renewal, policy change, archive mutation, deletion, production write, or runtime mutation.

## Run
```bash
node --check scripts/phase126-change-control-review.mjs
node scripts/phase126-change-control-review.mjs --self-test
node scripts/phase126-change-control-review.mjs --planReport artifacts/phase125/change-control-plan-report.json --plan artifacts/phase125/change-control-plan.json --review artifacts/phase126/change-control-review.json --out artifacts/phase126/change-control-review-report.json
```

## Handoff
The audit report explicitly emits the three non-execution flags. The source review record supplied to the Phase129 chain audit must also carry those flags; this audit never rewrites the source record.
