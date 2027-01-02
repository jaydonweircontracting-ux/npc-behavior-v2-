# Phase187 — Governance Improvement Implementation Authorization Audit

## Purpose
Verify that each improvement action emerging from Phase186 has explicit, current, scope-bounded authorization before a separate executor may act. Confirm source linkage, approval authority, role separation, preconditions, rollback and containment planning, execution window, and independent verification requirements. This audit never executes or authorizes an action itself.

## Inputs and checks
Requires a Phase186 report with status GOVERNANCE_POST_RESPONSE_LEARNING_IMPROVEMENT_VERIFIED_READ_ONLY and no findings. The authorization register must bind the exact SHA-256 of the Phase186 report, be recently reviewed, and attest to read-only operation. It supplies a sourceActions manifest whose unique action and lesson IDs must match the Phase186 actionsChecked count; each source action has exactly one plan and each plan exactly one matching approval. The named authorizer must match the approver on that approval.

Each Phase186 improvement action must have exactly one unique plan and a matching approval. Approval must be approved, current, hash-bound to authority evidence, and match the exact action, scope, and target. Each plan must identify distinct authorizer, executor, and independent verifier; bounded scope; hash-bound plan evidence; explicit preconditions; rollback and containment plans; an execution window; and independent verification requirements.

Plans must remain NOT_EXECUTED. The audit blocks scope mismatch, expired or unsupported authority, role overlap, missing safeguards, and any indication that implementation, plan state, decisions, controls, or production/runtime state was changed.

## Run
node --check scripts/phase187-governance-improvement-implementation-authorization-audit.mjs
node scripts/phase187-governance-improvement-implementation-authorization-audit.mjs --self-test
node scripts/phase187-governance-improvement-implementation-authorization-audit.mjs --phase186Report <phase186-report.json> --authorizationRegister <authorization.json> --out <report.json>

All paths must be repository-contained. The audit recomputes the Phase186 report SHA-256 and compares it with the register binding. Self-tests cover valid authorization, wrong source hash, approval scope mismatch, role overlap, attempted execution, and missing rollback planning.

## Authority boundary
Successful output is GOVERNANCE_IMPROVEMENT_IMPLEMENTATION_AUTHORIZATION_VERIFIED_READ_ONLY; otherwise output is GOVERNANCE_IMPROVEMENT_IMPLEMENTATION_AUTHORIZATION_BLOCKED. A successful audit is not authorization to execute. No implementation, plan mutation, decision or control change, notification, production write, or runtime mutation occurs.
