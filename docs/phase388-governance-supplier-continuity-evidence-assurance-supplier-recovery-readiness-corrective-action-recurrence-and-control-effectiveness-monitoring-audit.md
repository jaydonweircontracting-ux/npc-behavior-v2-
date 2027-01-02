# Phase 388 — Corrective Action Recurrence and Control Effectiveness Monitoring

## Purpose

Identify repeated findings associated with the same control and normalized root cause, and flag monitoring records that are stale, incomplete, or beyond configured control thresholds. This is a deterministic, read-only register audit. It evaluates supplied metadata; it does not inspect evidence contents or independently establish that a control is effective.

## Input

The JSON input contains:

- `findings`: array of finding records.
- `recurrencePolicy`: optional policy with `windowDays` (default 365) and `threshold` (default 2).

Each finding may contain:

| Field | Description |
|---|---|
| `id` | Stable finding identifier; must be unique |
| `occurredAt` | ISO date/time when the finding occurred |
| `controlId` | Identifier of the control associated with the finding |
| `rootCauseKey` | Normalized root-cause key used to group recurrence |
| `correctiveAction.status` | Action status; closed/complete actions should include effectiveness evidence |
| `correctiveAction.effectiveness` | Set to `ineffective` or `failed` when action effectiveness failed |
| `correctiveAction.effectivenessEvidence` | Reference supporting effectiveness assessment |
| `controlMonitoring` | Optional monitoring record described below |

### Control monitoring fields

- `owner`: accountable monitoring owner.
- `lastCheckedAt`: ISO date/time of latest monitoring.
- `maxAgeDays`: maximum permitted age of the monitoring record.
- `evidence`: evidence reference for the monitoring result.
- `measuredValue`: numeric measured result.
- `failureThreshold`: numeric failure boundary.
- `thresholdDirection`: `max` flags values above the threshold; `min` flags values below it.

## Checks

1. Finding ID uniqueness and occurrence-date validity.
2. Presence of control and normalized root-cause identifiers.
3. Repeated control/root-cause pairs within the configured rolling window.
4. Failed corrective-action effectiveness and missing effectiveness references on closed actions.
5. Monitoring ownership, last-check freshness, and evidence reference.
6. Numeric threshold configuration and control-threshold breaches.
7. Summary counts for recurrence groups, recurrence breaches, stale monitoring, and threshold breaches.

Recurrence is counted per control/root-cause pair using occurrence dates within a rolling window. The report emits a blocker when the configured threshold is reached. Multiple overlapping windows can be reported for a longer series; interpret them as recurrence signals, not independent incidents.

## Status and exit codes

- `PASS`: no metadata issues detected.
- `REVIEW`: one or more monitoring or register gaps need attention.
- `BLOCKED`: a configured recurrence threshold, control threshold, or failed effectiveness condition is detected, or the policy itself is invalid.
- Exit code 0 = PASS, 1 = REVIEW, 2 = BLOCKED.

A PASS is not proof of control effectiveness. Root-cause grouping depends on consistent supplied keys; evidence references are not authenticated; monitoring results are not independently measured. Threshold semantics must be selected to match the metric being monitored. A recurrence blocker should trigger root-cause reassessment and review of prior corrective actions under the governing process.

## Usage

```sh
node scripts/phase388-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-corrective-action-recurrence-and-control-effectiveness-monitoring-audit.mjs --input findings-register.json
node scripts/phase388-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-corrective-action-recurrence-and-control-effectiveness-monitoring-audit.mjs --input findings-register.json --output phase388-report.json
node scripts/phase388-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-corrective-action-recurrence-and-control-effectiveness-monitoring-audit.mjs --self-test
```

The script reads the supplied register and optionally writes a separate report. It does not modify source registers, game runtime, or application files.
