# Phase 331 — Supplier Continuity Evidence Assurance: Recovery Time and Recovery Point Objective Validation, Service Restoration Evidence, and Dependency Recovery Audit

## Purpose
Review approved recovery targets against measured restoration tests, validate the recorded data recovery point, assess dependency recovery sequencing, and confirm service restoration validation and sign-off.

## Input contract
- `recoveryPlans[]`: `id`, `service`, `owner`, `criticality`, `rtoTargetMinutes`, `rpoTargetMinutes`, `approvedOn`, `approvalRef`, `lastReviewedOn`, `dependencies[]`. Each dependency includes `name`, `owner`, `recoverySequence`, `readinessEvidenceRef`.
- `restorationTests[]`: `id`, `recoveryPlanId`, `startedAt`, `serviceRestoredAt`, `dataRecoveryPointAt`, `evidenceRef`, `validator`, `validatedAt`, `result` (passed | failed | partial). Failed/partial tests require `gapActionRef`; passed tests require `serviceValidationRef`, `signoffAuthority`, `signedOffAt`. Optional `dependencyResults[]` include `dependencyName`, `readyAt`, `validationRef`, `status` (ready | failed | not_applicable).

Dates must be parseable timestamps; target values are minutes. The RPO calculation treats the interval between test start and the recorded recoverable data point as the measured data-loss window. Adapt that convention only where the approved recovery methodology explicitly defines a different measurement point.

## Checks
1. Plan and test identity, mandatory metadata, approved target values, and date validity.
2. RTO measurement against elapsed time from test start to service restoration.
3. RPO measurement against the recorded data recovery point.
4. Invalid chronology and target breaches.
5. Dependency ownership, recovery sequence, readiness evidence, and test result coverage.
6. Corrective-action references for failed or partial tests.
7. Service validation and authorized sign-off for passed tests.
8. Traceability from every recovery plan to a restoration test.

## Usage
```sh
node scripts/phase331-governance-supplier-continuity-evidence-assurance-recovery-time-point-objective-service-restoration-dependency-recovery-audit.mjs --input recovery-register.json
node scripts/phase331-governance-supplier-continuity-evidence-assurance-recovery-time-point-objective-service-restoration-dependency-recovery-audit.mjs --input recovery-register.json --output phase331-report.json
node scripts/phase331-governance-supplier-continuity-evidence-assurance-recovery-time-point-objective-service-restoration-dependency-recovery-audit.mjs --self-test
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED or input/usage failure

## Assurance boundary
This structural audit does not independently authenticate timestamps, establish the correctness of RTO/RPO targets, prove recoverability, or certify service fitness. Confirm the measurement convention, test scope, source evidence, and sign-off authority with accountable continuity owners. Input is read-only; optional output contains the report only.

## Execution record
Scripts/docs-only change. Runtime tests, Muse review, Actions, Pages deployment, and live application verification are NOT RUN unless separately evidenced.
