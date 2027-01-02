# Phase 368 — Supplier Performance Scorecards and Service Review

## Purpose
Audit supplier scorecard metadata, measurable service indicators, target performance, evidence references, service review records, and corrective-action follow-through. The script is deterministic and read-only.

## Input
- \`suppliers[]\`: \`id\`.
- \`metrics[]\`: \`id\`, \`supplierId\`, \`name\`, \`unit\`, numeric \`target\`, \`direction\` (higher/lower/equal), \`measurementFrequency\`, \`owner\`.
- \`scorecards[]\`: \`id\`, \`supplierId\`, \`periodStart\`, \`periodEnd\`, \`recordedAt\`, \`reviewer\`, \`overallRating\`, \`observations[]\` with \`metricId\`, numeric \`actual\`, \`measuredAt\`, \`evidenceReference\`, and optional \`varianceExplanation\`.
- \`serviceReviews[]\`: \`id\`, \`supplierId\`, \`heldAt\`, \`chair\`, \`attendees\`, \`agendaReference\`, \`minutesReference\`, \`decisions\`, \`nextReviewDueAt\`.
- \`correctiveActions[]\`: \`supplierId\`, \`sourceScorecardId\`, \`owner\`, \`dueAt\`, \`status\`, \`closureEvidence\`, \`repeatFinding\`, \`rootCauseReference\`.

Dates should be ISO-8601 strings.

## Checks
1. Metric identity, supplier linkage, units, targets, direction, frequency, and ownership.
2. Scorecard identity, supplier linkage, reporting period, reviewer, overall rating, and recorded observations.
3. Observation-to-metric linkage, numeric actual, measurement date, evidence reference, and explanation of target variance.
4. Service review identity, supplier linkage, date, chair, attendees, agenda, minutes, decisions, and next review date.
5. Overdue service reviews and corrective actions.
6. Corrective-action linkage to supplier and source scorecard, ownership, due date, closure evidence, and root-cause reference for repeat findings.

## Usage
\`\`\`sh
node scripts/phase368-governance-supplier-continuity-evidence-assurance-supplier-performance-scorecards-and-service-review-audit.mjs --self-test
node scripts/phase368-governance-supplier-continuity-evidence-assurance-supplier-performance-scorecards-and-service-review-audit.mjs --input supplier-performance-register.json --output supplier-performance-audit.json
\`\`\`

## Status and exit codes
- \`PASS\`: no metadata issues.
- \`REVIEW\`: incomplete or ambiguous records need human review.
- \`BLOCKED\`: blockers include unresolved supplier/metric/scorecard links, overdue service reviews, and overdue corrective actions.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED.

## Limitations
The audit does not calculate SLA performance from raw telemetry, validate metric definitions or targets, verify source evidence, establish contractual breach, or determine whether a supplier's service is acceptable. Numeric observations are checked against supplied target direction, but aggregation, weighting, exclusions, and scoring methodology remain organization-defined. References are not independently inspected. PASS is not proof of service quality or contractual compliance.
