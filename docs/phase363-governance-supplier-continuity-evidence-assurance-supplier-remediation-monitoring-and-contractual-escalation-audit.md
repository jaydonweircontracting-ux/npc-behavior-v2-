# Phase 363 — Supplier Remediation Monitoring and Contractual Escalation

## Purpose
Assess whether supplier remediation commitments are assigned, time-bound, monitored, evidenced, and escalated when milestones or contractual obligations are missed. This is a deterministic, read-only register metadata audit.

## Input
JSON object fields:
- `suppliers[]`: `id`, `owner`.
- `remediationActions[]`: `id`, `supplierId`, `findingReference`, `owner`, `commitment`, `dueAt`, `nextMilestoneAt`, `status`, `closureEvidence`, `riskOwner`, `acceptanceExpiresAt`, `repeatFinding`, `rootCauseReviewed`, `contractualBreach`, `escalationId`.
- `monitoringReviews[]`: `supplierId`, `reviewer`, `reviewedAt`, `actionIds[]`, `progressClaimed`, `progressEvidence`, `milestoneMissed`, `recoveryPlanReference`.
- `escalations[]`: `id`, `trigger`, `decisionOwner`, `raisedAt`, `contractReference`, `decision`, `status`, `resolutionEvidence`, `responseDueAt`.

Dates should be ISO-8601 strings.

## Checks
1. Stable action and escalation IDs; supplier references resolve.
2. Findings, commitments, accountable owners, due dates and next milestones are recorded.
3. Open overdue actions block; closed actions require closure evidence; accepted actions require a risk owner and expiry.
4. Repeat findings require root-cause review.
5. Monitoring reviews identify reviewer/date and link to known actions; claimed progress and missed milestones require evidence/recovery references.
6. Contractual breaches require linked escalation records.
7. Escalations record trigger, decision owner, date, contract reference and decision; overdue response deadlines block; resolution requires evidence.

## Usage
```sh
node scripts/phase363-governance-supplier-continuity-evidence-assurance-supplier-remediation-monitoring-and-contractual-escalation-audit.mjs --self-test
node scripts/phase363-governance-supplier-continuity-evidence-assurance-supplier-remediation-monitoring-and-contractual-escalation-audit.mjs --input supplier-remediation-register.json --output supplier-remediation-audit.json
```

## Status and exit codes
- `PASS`: no metadata issues.
- `REVIEW`: non-blocking gaps require human review.
- `BLOCKED`: blockers include unresolved supplier identity, duplicate/missing identifiers, overdue remediation, un-escalated contractual breach, or overdue escalation response.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED.

## Limitations
The script does not contact suppliers, verify actual work, inspect attached evidence, interpret contract terms, calculate legal breach, or decide whether escalation is proportionate. Evidence references and declarations are trusted as supplied. A clean result is not proof that remediation is effective or that contractual rights have been enforced.
