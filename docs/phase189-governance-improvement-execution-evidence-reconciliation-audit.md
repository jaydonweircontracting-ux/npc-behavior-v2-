# Phase189 — Governance Improvement Execution Evidence Reconciliation Audit

## Purpose
Independently reconcile recorded improvement executions against Phase188 preflight and the exact authorized plan. Check exact action, approval, scope, target and executor linkage; ordered execution timestamps; before/after state digests; change evidence; independent verification; and exception/containment evidence for partial or failed work. This audit observes records only and never performs an improvement.

## Inputs
Requires a Phase188 report with status GOVERNANCE_IMPROVEMENT_EXECUTION_PREFLIGHT_VERIFIED_READ_ONLY and no findings. The execution register binds the exact SHA-256 of the Phase188 report, is recently reviewed, and attests to read-only operation.

Every authorized plan must map to exactly one execution event. Successful, failed, partial, and rolled-back results require hash-bound execution evidence and independent verification by someone other than the executor. Failed or partial work requires an exception, containment owner, and containment evidence. Rolled-back work requires a timestamp and rollback proof. Counts must reconcile with the Phase188 plan count.

## Run
node --check scripts/phase189-governance-improvement-execution-evidence-reconciliation-audit.mjs
node scripts/phase189-governance-improvement-execution-evidence-reconciliation-audit.mjs --self-test
node scripts/phase189-governance-improvement-execution-evidence-reconciliation-audit.mjs --phase188Report <phase188-report.json> --executionRegister <executions.json> --out <report.json>

All paths must be repository-contained. The audit recomputes the Phase188 report SHA-256 and requires an exact register binding. Self-tests cover wrong source hash, scope mismatch, verifier overlap, uncontained partial result, and record mutation.

## Authority boundary
Successful output is GOVERNANCE_IMPROVEMENT_EXECUTION_EVIDENCE_RECONCILED_READ_ONLY; otherwise it is GOVERNANCE_IMPROVEMENT_EXECUTION_EVIDENCE_RECONCILIATION_BLOCKED. The audit does not execute actions or modify execution records, decisions, controls, notifications, production, or runtime state.
