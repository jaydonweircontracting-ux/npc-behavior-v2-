# Phase188 — Governance Improvement Execution Preflight Audit

## Purpose
Revalidate authorization and operational readiness immediately before a separately authorized executor performs an improvement. This phase checks that approval remains current, the execution window is open, all preconditions have evidence, rollback is ready, the environment is safe, and an independent preflight reviewer confirms the exact scope and target. It does not execute the improvement.

## Inputs
Requires a Phase187 report with status GOVERNANCE_IMPROVEMENT_IMPLEMENTATION_AUTHORIZATION_VERIFIED_READ_ONLY and no findings. The preflight register binds the exact SHA-256 of that report, is reviewed within 24 hours, and attests to read-only operation.

Every authorized plan must be represented once. Each plan must have current approval evidence, distinct authorizer/executor/verifier roles, an open execution window, satisfied evidence-backed preconditions, independent scope-matched READY preflight, and evidence that rollback is prepared. Global change freeze, security hold, and unresolved critical incident gates must be clear; environment readiness must be evidenced.

## Run
node --check scripts/phase188-governance-improvement-execution-preflight-audit.mjs
node scripts/phase188-governance-improvement-execution-preflight-audit.mjs --self-test
node scripts/phase188-governance-improvement-execution-preflight-audit.mjs --phase187Report <phase187-report.json> --preflightRegister <preflight.json> --out <report.json>

All paths must be repository-contained. The report SHA-256 is recomputed and compared with the register binding. Self-tests cover wrong source hash, blocked preflight, expired approval, active change freeze, and attempted execution.

## Authority boundary
Successful output is GOVERNANCE_IMPROVEMENT_EXECUTION_PREFLIGHT_VERIFIED_READ_ONLY; otherwise it is GOVERNANCE_IMPROVEMENT_EXECUTION_PREFLIGHT_BLOCKED. A successful preflight is not execution authorization by this audit. No execution, authorization change, control mutation, decision change, notification, production write, or runtime mutation occurs.
