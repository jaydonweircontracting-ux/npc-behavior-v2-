# Phase 407 — Incident Trend Intelligence, Root-Cause Clustering and Preventive Risk Audit

## Purpose
A deterministic, read-only audit that groups incidents by an explicitly supplied root-cause key, summarizes recurrence and severity patterns, and checks whether recurring causes have current preventive controls. It does not infer root causes, calculate statistical causality, assign owners or change records.

## Input
UTF-8 JSON object:
- `incidents`: records with `id`, `rootCauseKey`, `openedAt`, `severity`, and `status`.
- `preventiveControls`: records with `id`, `rootCauseKey`, `owner`, `status`, `nextReviewAt`, optional `evidenceRef`.
- `evidence`: records with `id`, `reference`, `capturedAt`, and optional `kind`.

Dates should be ISO-8601. The evaluator accepts an explicit clock and a lookback window; CLI execution uses the documented fixed clock 2027-01-02T00:00:00Z and a 90-day default window.

## Checks and summaries
1. Missing/duplicate IDs and evidence-reference defects.
2. Incidents without usable root-cause keys or valid opening dates.
3. Recurrent clusters and clusters with at least three incidents inside the lookback window.
4. Recurrence involving high/critical severity, using the explicit severity mapping in the script.
5. Recurrent causes without linked preventive controls or without any active/implemented control.
6. Preventive controls with missing owners/status, invalid or overdue review dates, or missing/unregistered evidence.
7. Cluster counts, recent counts, severity labels, first/latest observation, median inter-incident gap, and preventive-control coverage.

Severity rank is descriptive only: CRITICAL/SEV1=5, HIGH/SEV2=4, MEDIUM/MODERATE/SEV3=3, LOW/SEV4=2, INFO/INFORMATIONAL=1. Unknown labels are flagged for review and receive no rank. No probabilistic risk score is asserted.

## Report and exit codes
The report contains audit identity, read-only/mutation flags, evaluation time, lookback window, status, issues, summary and sorted root-cause clusters.
- `PASS`: no metadata issues found.
- `REVIEW`: review-level issues exist.
- `BLOCKED`: identity blockers exist.
- Exit `0`: PASS; `1`: REVIEW; `2`: BLOCKED or invalid invocation.

## Usage
```sh
node scripts/phase407-incident-trend-intelligence-root-cause-clustering-preventive-risk-audit.mjs --self-test
node scripts/phase407-incident-trend-intelligence-root-cause-clustering-preventive-risk-audit.mjs --input register.json
node scripts/phase407-incident-trend-intelligence-root-cause-clustering-preventive-risk-audit.mjs --input register.json --lookback-days 180 --output report.json
```

## Limitations
Clusters are based only on caller-supplied root-cause keys. Shared labels may be wrong, incomplete or too broad; clustering is not causal proof. The fixed CLI clock supports reproducibility, not live-time monitoring. The lookback window is calendar-duration arithmetic in milliseconds, not business days. This audit does not model exposure, incident rates per operating hours, severity-specific thresholds, control efficacy, or confidence intervals. Human review is required before preventive or operational decisions.
