# Phase190 — Governance Improvement Outcome and Benefit Verification Audit

## Purpose
Verify that each reconciled improvement execution produced its declared benefit, met explicit acceptance criteria, and did not breach regression guardrails. This is a read-only evidence audit: it measures and reconciles records but does not execute changes, alter outcomes, or approve further work.

## Inputs and evidence contract
Requires a Phase189 report with exact status `GOVERNANCE_IMPROVEMENT_EXECUTION_EVIDENCE_RECONCILED_READ_ONLY`, no findings, and a positive `executionsChecked` count. The outcome register binds the SHA-256 of the exact Phase189 report bytes, carries a review timestamp no older than 30 days, and attests to read-only handling.

Because Phase189 publishes aggregate execution counts rather than individual execution IDs, the register must supply an `executionOutcomes` manifest with exactly one record per reconciled execution. Each record links execution ID, action ID, approval ID, successful execution evidence, expected benefit, plan owner, executor, outcome owner, ordered baseline/observation windows, and an independent reviewer distinct from both executor and plan owner.

Each metric has numeric baseline and observed values, matching units, direction (`INCREASE` or `DECREASE`), a minimum absolute delta, and separate hash-bound baseline and observation evidence. Each record also supplies evidence-backed acceptance criteria and at least one regression guardrail (`MAX` or `MIN`). The declared `VERIFIED_BENEFIT` disposition is accepted only when every metric threshold and criterion passes and every guardrail remains within threshold.

## Run
```bash
node --check scripts/phase190-governance-improvement-outcome-benefit-verification-audit.mjs
node scripts/phase190-governance-improvement-outcome-benefit-verification-audit.mjs --self-test
node scripts/phase190-governance-improvement-outcome-benefit-verification-audit.mjs --phase189Report <phase189-report.json> --outcomeRegister <outcomes.json> --out <report.json>
```

All paths must remain inside the repository. The audit recomputes the source report digest. Self-tests cover a valid benefit, wrong source hash, missing/invalid baseline evidence, regression breach, reviewer/executor overlap, unit mismatch, and attempted outcome-record mutation.

## Authority boundary
Successful output is `GOVERNANCE_IMPROVEMENT_OUTCOME_BENEFITS_VERIFIED_READ_ONLY`; otherwise output is `GOVERNANCE_IMPROVEMENT_OUTCOME_BENEFITS_BLOCKED`. No action, outcome record, decision, control, notification, production state, or runtime state is changed.
