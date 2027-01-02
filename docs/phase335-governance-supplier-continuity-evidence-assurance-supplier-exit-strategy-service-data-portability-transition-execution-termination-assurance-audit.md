# Phase 335 — Supplier Exit Strategy, Service/Data Portability, Transition Execution, and Termination Assurance Audit

## Purpose

Assess the completeness and traceability of supplier exit plans, portability obligations, service transition readiness, termination controls, and residual obligation closure. The script is deterministic and read-only.

## Input

JSON object with an `exitPlans` array and optional `policy.reviewMaxAgeDays` (default 365). Records support:

| Field | Purpose |
|---|---|
| `exitPlanId`, `supplierId` | Unique plan and supplier linkage |
| `contractId` | Governing contract reference |
| `exitTrigger` | Trigger/authority for invoking exit |
| `exitStrategyEvidenceId` | Approved exit strategy evidence |
| `portabilityRequired` | Explicit portability scope decision |
| `dataExportEvidenceId`, `dataFormat` | Data export evidence and format |
| `assetReturnEvidenceId` | Asset return evidence |
| `serviceTransitionRequired` | Explicit service transition scope |
| `transitionPlanId` | Transition plan reference |
| `receivingPartyId`, `receivingPartyAccepted` | Receiving party and acceptance |
| `transitionMilestonesComplete` | Completion of transition milestones |
| `terminationStatus` | For example, planned, in_progress, or terminated |
| `accessRevoked` | Confirmation supplier access was revoked |
| `residualObligationsClosed` | Confirmation of residual obligation closure |
| `terminationEvidenceId` | Termination evidence reference |
| `dataDispositionConfirmed` | Return, retention, or secure disposal confirmation |
| `transitionOwner`, `owner` | Operational and accountable plan owners |
| `lastReviewedAt` | Last exit-plan review date |
| `disputesOrClaimsOpen`, `claimsOwner` | Open claim/dispute tracking |

## Checks

1. Unique exit-plan IDs and supplier/contract linkage.
2. Exit triggers, authority, and approved strategy evidence.
3. Explicit portability scope and data export/format/asset return evidence where required.
4. Transition plan, receiving-party identification and acceptance, and milestone completion.
5. Termination evidence, supplier access revocation, and data disposition.
6. Residual obligations and open claims/dispute ownership.
7. Accountable plan/transition owners and review-date freshness.

## Status and limitations

- `PASS`: no issues found in supplied records.
- `REVIEW`: missing, stale, or incomplete evidence requires assessment.
- `BLOCKED`: critical termination/access or structural control blockers exist.

The audit does not execute a supplier exit, revoke credentials, transfer data, validate actual deletion, determine legal retention duties, or confirm receiving-party operational capability. It assesses only the records provided.

## Usage

```bash
node scripts/phase335-governance-supplier-continuity-evidence-assurance-supplier-exit-strategy-service-data-portability-transition-execution-termination-assurance-audit.mjs --input exit-plans.json
node scripts/phase335-governance-supplier-continuity-evidence-assurance-supplier-exit-strategy-service-data-portability-transition-execution-termination-assurance-audit.mjs --input exit-plans.json --output phase335-report.json
node scripts/phase335-governance-supplier-continuity-evidence-assurance-supplier-exit-strategy-service-data-portability-transition-execution-termination-assurance-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED, and `2` for invocation errors. The exported `evaluate(input, nowValue)` supports deterministic timestamp-based testing.
