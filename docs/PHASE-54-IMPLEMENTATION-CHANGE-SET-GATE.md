# Phase54 — Implementation Change-Set and Regression Authorization Gate

## Purpose
Phase54 validates an explicitly authorized, bounded implementation change-set against Phase52's proposal contract and Phase53's independent review receipt. It does not execute commands, edit files, generate patches, commit, or deploy.

## Run
```bash
node scripts/phase54-implementation-change-set-gate.mjs \
  --phase53-report artifacts/phase53-independent-review-receipt.json \
  --phase52-report artifacts/phase52-repair-proposal-contract.json \
  --proposal artifacts/phase52-repair-proposal.json \
  --change-set artifacts/phase54-implementation-change-set.json \
  --authorization artifacts/phase54-implementation-authorization.json \
  --out artifacts/phase54-implementation-change-set-gate.json
```

## Required contracts
- Phase53 must be `INDEPENDENT_REVIEW_ACCEPTED_PLANNING_ONLY` and bind the exact Phase52 report and proposal hashes.
- Phase52 must be `PROPOSAL_CONTRACT_READY_FOR_HUMAN_REVIEW` and bind the exact proposal hash.
- A separate authorization must explicitly say `AUTHORIZE_BOUNDED_IMPLEMENTATION`, set `authorized: true`, identify the authorizer, timestamp and rationale, and bind exact Phase53, proposal and change-set hashes.
- Authorization scope and owner function must exactly match the reviewed proposal.
- The change-set must name the exact owner function, contain only unique repository-relative files already permitted by the proposal, and state the expected behavior.
- Every regression test must include before/after commands, expected outcome and a baseline SHA-256.
- Independent post-change verification and rollback/re-verification instructions are mandatory.

## Fail-closed behavior
Globs, traversal, absolute paths, duplicate paths, scope expansion, stale hashes, absent approval, missing tests, patch payloads and execution flags are rejected. A successful result means only that the change-set is authorized for a separate execution review. The gate itself never runs the supplied test commands.

## Authority boundary
Even a passing report does not automatically execute or apply code. Runtime edits, patch application, commits, deployment, RNG consumption changes and scheduler mutations remain blocked by this tool and require a distinct execution step under the project's explicit authorization protocol.

The gate report includes the authorized change-set scope and test contract so downstream handoff checks can compare exact file/function scope against the Phase54 receipt.
