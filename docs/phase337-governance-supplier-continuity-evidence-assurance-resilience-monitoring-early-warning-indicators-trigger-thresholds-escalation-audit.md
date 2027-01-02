# Phase 337 — Resilience Monitoring, Early-Warning Indicators, Trigger Thresholds, and Escalation Audit

## Purpose

Assess whether supplier continuity indicators have defined metrics and thresholds, current observations, accountable monitoring ownership, and traceable escalation when warning or critical triggers are reached.

## Input

JSON object with `indicators`, `events`, and optional `policy.maxObservationAgeDays` (default 30).

Indicator fields: `indicatorId`, `supplierId`, `metricName`, `unit`, `warningDirection` (`above` or `below`), `warningThreshold`, `criticalThreshold`, `observedValue`, `observedAt`, `monitoringOwner`, `escalationRouteId`, and optional `trendStatus` / `trendAssessmentId`.

Event fields: `eventId`, `indicatorId`, `triggerLevel` (`warning` or `critical`), `detectedAt`, `triggered`, `escalationRecordId`, `acknowledged`, `responseOwner`, `status`, `nextReviewAt`, and `closureEvidenceId`.

## Checks

1. Register shape, unique IDs, supplier and indicator linkage.
2. Metric definitions, units, thresholds, direction, and threshold ordering.
3. Observation values and configurable freshness.
4. Warning and critical threshold evaluation.
5. Monitoring owner, escalation route, and deteriorating-trend assessment.
6. Event linkage, trigger classification, and detection timestamp.
7. Escalation record, acknowledgement, and response ownership.
8. Next review scheduling for open events and closure evidence for closed events.

## Status and limitations

- `PASS`: no issues detected in supplied records.
- `REVIEW`: warning triggers, stale observations, or incomplete evidence require assessment.
- `BLOCKED`: critical threshold breaches, invalid threshold ordering, duplicate identifiers, or triggered events without escalation records exist.

This is a deterministic, read-only register audit. It does not connect to monitoring systems, verify supplier telemetry, deliver notifications, or replace human risk assessment. Threshold semantics must match each metric's operational meaning.

## Usage

```bash
node scripts/phase337-governance-supplier-continuity-evidence-assurance-resilience-monitoring-early-warning-indicators-trigger-thresholds-escalation-audit.mjs --input monitoring.json
node scripts/phase337-governance-supplier-continuity-evidence-assurance-resilience-monitoring-early-warning-indicators-trigger-thresholds-escalation-audit.mjs --input monitoring.json --output phase337-report.json
node scripts/phase337-governance-supplier-continuity-evidence-assurance-resilience-monitoring-early-warning-indicators-trigger-thresholds-escalation-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW or successful self-test, `1` for BLOCKED, and `2` for invocation errors. The exported `evaluate(input, nowValue)` supports deterministic evaluation.
