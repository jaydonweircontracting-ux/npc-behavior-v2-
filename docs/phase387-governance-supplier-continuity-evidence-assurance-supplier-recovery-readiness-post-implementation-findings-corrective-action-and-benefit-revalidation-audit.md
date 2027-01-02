# Phase 387 — Post-Implementation Findings, Corrective Action Governance, and Benefit Revalidation

## Purpose

Audit the governance trail from an assurance finding through root-cause linkage, corrective action, closure, independent effectiveness review, and (where required) benefit revalidation. The evaluator is read-only and deterministic. It checks register metadata and evidence references; it does not open, authenticate, or independently assess referenced evidence.

## Input

Supply a JSON object containing a `findings` array. Each finding supports:

| Field | Description |
|---|---|
| `id` | Stable unique finding identifier |
| `severity` | `critical`, `high`, `medium`, or `low` |
| `status` | `open`, `contained`, `action-in-progress`, `pending-validation`, `closed`, or `accepted` |
| `rootCauseRef` | Reference linking the finding to documented root-cause analysis |
| `riskAcceptanceRef` | Required when a finding is marked accepted |
| `correctiveAction` | Action record described below |
| `benefitRevalidation` | Optional revalidation record |

### Corrective action fields

- `id`: stable unique action identifier.
- `owner`: accountable action owner.
- `dueAt`: valid due date/time.
- `status`: `planned`, `in-progress`, `pending-validation`, `closed`, or `cancelled`.
- `closureEvidence`: evidence reference required when the finding or action is closed.
- `effectivenessReview`: optional review with `reviewer`, `independent` (must be true), `outcome` (`effective`, `partially-effective`, or `ineffective`), `reviewedAt`, and `evidence`.

### Benefit revalidation fields

When `required` is true, provide `completedAt`, `evidence`, and `outcome` (`confirmed`, `not-confirmed`, or `inconclusive`). A future-dated, incomplete, or unsupported revalidation is flagged. A `not-confirmed` result is a blocker.

## Checks

1. Finding and corrective-action ID presence and uniqueness.
2. Finding severity/status validity and root-cause linkage.
3. Corrective-action owner, due date, status, and overdue state.
4. Closure evidence for closed findings/actions.
5. Independent effectiveness reviewer, review date, outcome, and evidence reference.
6. Escalation signals for ineffective or partially effective actions.
7. Required benefit revalidation completeness and outcome.
8. Documented risk acceptance for findings marked accepted.

## Status and exit codes

- `PASS`: no metadata issues detected.
- `REVIEW`: one or more governance gaps require attention.
- `BLOCKED`: one or more blocking conditions exist, including missing closure evidence, ineffective corrective action, or a benefit that was not reconfirmed.
- Exit code 0 = PASS, 1 = REVIEW, 2 = BLOCKED.

A PASS does not establish that a corrective action worked in practice. An evidence reference is not proof of its contents, reviewer independence is based on the supplied declaration, and the evaluator does not decide whether a risk acceptance is substantively appropriate. A failed or partial effectiveness result should lead to a newly owned action or formal reopening in the governing process.

## Usage

```sh
node scripts/phase387-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-post-implementation-findings-corrective-action-and-benefit-revalidation-audit.mjs --input findings-register.json
node scripts/phase387-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-post-implementation-findings-corrective-action-and-benefit-revalidation-audit.mjs --input findings-register.json --output phase387-report.json
node scripts/phase387-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-post-implementation-findings-corrective-action-and-benefit-revalidation-audit.mjs --self-test
```

The script reads the input register and optionally writes a separate report. It does not modify application runtime, game state, or source registers.
