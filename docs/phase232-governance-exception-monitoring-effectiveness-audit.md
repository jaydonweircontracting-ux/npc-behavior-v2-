# Phase232 — Governance Assurance Policy Exception Monitoring and Compensating-Control Effectiveness Audit

## Purpose
Read-only verification that active policy exceptions remain within expiry and that their assigned compensating controls are defined, active, independently monitored, tested against a stable baseline, and producing passing results.

## Registers
Each JSON register must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Exceptions**: `items[]` with unique `exceptionId`, status (ACTIVE/REVOKED/EXPIRED/CLOSED), policy reference/digest, approval reference/digest, expiry timestamp, and `compensatingControlIds[]`.
- **Controls**: `items[]` with unique `controlId`, linked exception ID, status, owner, control objective, test method, baseline reference/digest, and positive `maxMonitoringGapDays`.
- **Monitoring**: `items[]` with monitoring ID, exception/control IDs, independent monitor, performed timestamp, result (PASS/FAIL/NOT_TESTED), evidence reference/digest, and matching baseline digest. Optional remediation-required records must include remediation reference/digest.
- **Policy**: reserved for policy-level requirements; currently integrity-checked.

## Blocking controls
Expired active exceptions, missing compensating controls, unknown/mismatched or inactive controls, incomplete control definitions, missing baseline, absent/stale monitoring, invalid or failed test outcomes, baseline drift, owner self-monitoring, missing remediation evidence, and orphan controls or monitoring records are blockers.

## CLI
```sh
node scripts/phase232-governance-exception-monitoring-effectiveness-audit.mjs --self-test
node scripts/phase232-governance-exception-monitoring-effectiveness-audit.mjs --check --exceptions data/exceptions.json --controls data/controls.json --monitoring data/monitoring.json --policy data/policy.json --now 2027-01-03T00:00:00Z --out reports/phase232.json
```
All paths are confined to the repository. Any issue or register error is a downstream stop condition.

## Verification boundary
The audit verifies supplied monitoring evidence and declared baselines; it does not independently perform control tests or establish that a compensating control reduces risk in practice. Syntax checks, self-tests, and independent review remain separate gates.
