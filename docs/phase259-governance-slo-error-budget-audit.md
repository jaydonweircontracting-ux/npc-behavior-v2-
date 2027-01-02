# Phase259 — Governance Service-Level Objective Measurement and Error-Budget Audit

## Purpose
Read-only review of service ownership, SLO definitions, measurement windows, source traceability, observed values and alert lifecycle.

## Version 1 register
Root requires `schemaVersion: 1` and arrays:
- `services[]`: unique `id`, `name`, `owner`, `criticality` (`tier1`, `tier2`, `tier3`).
- `objectives[]`: unique `id`, `serviceId`, `name`, `metric`, `operator` (`<`, `<=`, `>`, `>=`), numeric `target`, positive `windowMinutes`, `errorBudgetPercent` from 0 to 100.
- `measurementWindows[]`: unique `id`, `objectiveId`, UTC `startedAt` and `endedAt`, `sourceReference`.
- `measurements[]`: unique `id`, `windowId`, numeric `observedValue`, UTC `measuredAt`, `sourceReference`.
- `alerts[]`: unique `id`, `objectiveId`, `severity`, `state` (`open`, `acknowledged`, `resolved`), `owner`, UTC `triggeredAt`; resolved alerts require UTC `resolvedAt` and `resolutionEvidence`.

## Checks
- Service and objective ownership, criticality and SLO target definitions.
- Measurement window chronology and objective linkage.
- Measurement values and timestamps within their declared windows.
- Source references for windows and observations.
- Sampled breach ratio compared with configured error budget.
- Alert ownership, state and resolution evidence.

The breach ratio is a simple sample-count ratio for the supplied observations. It is not a statistically weighted or time-integrated SLO calculation.

## CLI
```sh
node scripts/phase259-governance-slo-error-budget-audit.mjs --input <register.json> [--output <report.json>]
node scripts/phase259-governance-slo-error-budget-audit.mjs --self-test
```
Exit codes: 0 PASS, 1 BLOCKED, 2 invalid invocation, path or JSON.

## Assurance boundary
The utility reads supplied JSON only. It does not query monitoring platforms, validate metric semantics, calculate real production availability, or page responders. PASS is structural validation only; an error-budget warning is a signal for human review, not a live SLO determination.
