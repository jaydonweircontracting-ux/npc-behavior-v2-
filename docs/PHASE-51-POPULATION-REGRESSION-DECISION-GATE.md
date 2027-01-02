# Phase51 — Population Regression Decision Gate

## Purpose
Phase51 is a read-only policy gate after Phase50 artifact provenance validation and Phase46 population causal closure. It separates invalid evidence, a candidate requiring investigation, a repeated reviewed owner path awaiting human decision, and approval to prepare a bounded repair proposal.

## Run
\`\`\`bash
node scripts/phase51-population-regression-decision-gate.mjs \
  --phase50-report artifacts/phase50-artifact-chain-validation.json \
  --phase46-report artifacts/phase46-population-causal-closure.json \
  --review artifacts/phase51-human-policy-review.json \
  --out artifacts/phase51-population-regression-decision.json
\`\`\`
Omit --review to produce a hold decision when a repeated owner path is confirmed but no explicit review has been supplied.

## Decision states
- DECISION_BLOCKED_INVALID_OR_INCOMPLETE_EVIDENCE: Phase50 is not fully validated, its recorded Phase46 hash does not match the supplied report, or Phase46 has no supported finding.
- INVESTIGATION_REQUIRED_CANDIDATE_ONLY: Phase46 reports a candidate, but three-repeat owner confirmation is not established.
- OWNER_PATH_CONFIRMED_REVIEW_REQUIRED: the same reviewed owner path is confirmed, but explicit human policy approval is absent or incomplete.
- APPROVED_REPAIR_PROPOSAL_READY: a named reviewer explicitly approves a bounded proposal and binds the review to the exact Phase50/Phase46 file hashes.

## Human review contract
The review JSON must include:
- decision: APPROVE_REPAIR_PROPOSAL
- reviewer, reviewedAt, rationale
- proposedScope and rollbackPlan
- phase50Sha256 and phase46Sha256 matching the exact input files

Approval is deliberately narrow: it authorizes preparing a bounded repair proposal only. It does not authorize editing runtime, changing RNG/scheduler behavior, committing, deploying or applying a patch. Those require a separate explicit approval and independent verification.

## Safety and evidence
No runtime mutations, RNG consumption, scheduler changes, automatic fixes, or causal claims beyond Phase46 evidence. The output records each gate check, reviewer decision, hashes, next evidence and safety boundaries. Fail closed with exit code 2 unless a proposal is approved.
