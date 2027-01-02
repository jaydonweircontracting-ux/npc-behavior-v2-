# Phase247 — Governance Remediation Closure Reopening, Regression and Post-Closure Monitoring Audit

## Purpose
Read-only assessment of lifecycle events after closure: reopening, regression, failed retests, monitoring coverage, and consistency between current status and event history.

## Input registers
Each register requires `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.
- Remediations: `id`, `status`, `closedAt` when closed, optional `monitoringComplete`.
- Events: `id`, `remediationId`, `type` (closed/reopened/regression_detected/retest_passed/retest_failed/monitoring_passed/monitoring_failed), `occurredAt`, `actorId`, `evidenceRef`; failure events require `reason`.
- Policy: optional `monitoringWindowDays`, `requireMonitoringEvent`, `requirePassingRetestAfterFailure`, `closureTimestampToleranceMs`.

Events are ordered by timestamp. The audit checks lifecycle consistency, unresolved post-closure failures, and monitoring-window completion assertions.

## Run
```sh
node scripts/phase247-governance-remediation-post-closure-audit.mjs --self-test
node scripts/phase247-governance-remediation-post-closure-audit.mjs --remediations governance/phase247-remediations.json --events governance/phase247-events.json --policy governance/phase247-policy.json --now 2027-01-01T12:00:00Z --out reports/phase247-audit.json
```
Exit codes: 0 no blockers, 2 blocked audit, 1 input/execution error. Paths restricted to repository.

## Assurance boundary
The audit relies on supplied lifecycle events and assertions. It does not independently verify monitoring telemetry, retest execution, evidence authenticity, or external-system state. Run syntax checks, self-tests, independent review, and deployment separately.
