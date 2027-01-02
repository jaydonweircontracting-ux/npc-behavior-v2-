# Phase 303 — Supplier Continuity Monitoring Alert, Escalation and Evidence-Quality Audit

## Purpose
Review supplier continuity monitoring alerts for traceable detection, triage, escalation, updates, closure, and evidence quality. The audit is read-only and does not operate monitoring systems or determine incident severity independently.

## Input
JSON register containing:
- `suppliers`: supplier records with stable `id`.
- `alerts`: `id`, `supplierId`, `signal`, `severity`, `detectedAt`, `detectedBy`, `impact`, `owner`, `status`, `evidence`; optional `escalatedAt`, `escalatedTo`, `nextUpdateDueAt`, `closedAt`, `closureRationale`.
- `evidenceReviews`: `id`, `supplierId`, `evidenceReference`, `source`, `collectedAt`, `reviewedAt`, `reviewer`, `authenticity`, `completeness`, `currency`, `decision`; optional `remediationReference`.

## Checks
1. Stable alert/evidence-review identifiers and supplier linkage.
2. Alert signal, severity, detection timestamp, detector, impact, owner, and lifecycle status.
3. Escalation records for high/critical alerts, including timestamp chronology and recipient.
4. Overdue update commitments on open alerts.
5. Closure timestamp and rationale for closed alerts.
6. Evidence source, collection/review timestamps, reviewer, authenticity, completeness, currency, and disposition.
7. Follow-up reference when evidence is rejected.

High/critical escalation requirements are evidence prompts, not inferred contractual response times. Missing or invalid required links/timestamps may be BLOCKED; incomplete supporting evidence and overdue updates are REVIEW.

## Usage
```sh
node scripts/phase303-governance-supplier-continuity-monitoring-alert-escalation-evidence-quality-audit.mjs --self-test
node scripts/phase303-governance-supplier-continuity-monitoring-alert-escalation-evidence-quality-audit.mjs --input ./supplier-monitoring-alerts.json
node scripts/phase303-governance-supplier-continuity-monitoring-alert-escalation-evidence-quality-audit.mjs --input ./supplier-monitoring-alerts.json --output ./phase303-report.json
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED

## Assurance boundary
The audit evaluates supplied register structure and timestamp consistency only. It does not validate source-system telemetry, independently confirm supplier statements, assess evidence authenticity, or establish operational monitoring effectiveness. A PASS is limited to the defined checks and supplied records.
