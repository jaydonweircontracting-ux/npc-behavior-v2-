# Phase 379 — Dispute Resolution Performance and Procedural Compliance

## Purpose

Provide a deterministic, read-only review of dispute handling timeliness, backlog aging, procedural milestone completion, escalation evidence, and appeal turnaround. This phase evaluates register metadata; it does not decide the merits of a dispute or independently authenticate supporting evidence.

## Input

A UTF-8 JSON object with:

- `disputes`: array of dispute records.
- `policy`: optional SLA and process configuration.

Supported dispute fields include `id`, `category`, `status`, `owner`, `openedAt`, `acknowledgedAt`, `firstResponseAt`, `resolvedAt`, `outcome`, `escalationRequired`, `escalatedAt`, `milestones`, `appealFiledAt`, and `appealDecidedAt`. Milestones are objects with `name` and `completed`.

Policy fields: `acknowledgementDays`, `responseDays`, `resolutionDays`, `appealDays`, and `requiredMilestones`. SLA values are calendar-day thresholds. Omitted thresholds are not evaluated.

## Checks

1. Unique dispute identifiers and valid event dates.
2. Acknowledgement and first-response timing against configured targets.
3. Resolution duration and unresolved-case aging.
4. Required milestone completion, accountable ownership, and closure outcome.
5. Required escalation timestamp evidence.
6. Appeal decision turnaround and overdue undecided appeals.
7. Backlog aging, average completed resolution time, and grouped category/outcome counts.

The outcome grouping is descriptive only. Similar labels do not establish inconsistent treatment; meaningful consistency review requires comparable case facts, policy versions, and decision rationale.

## Status and severity

- `PASS`: no issues detected by the configured metadata checks.
- `REVIEW`: one or more review findings, including missing records or missed targets.
- `BLOCKED`: one or more structural blockers, such as duplicate IDs, invalid dates, or invalid negative SLA values.

A status is not a certification of procedural fairness, contractual compliance, or dispute validity.

## Usage

```sh
node scripts/phase379-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-dispute-resolution-performance-and-procedural-compliance-audit.mjs --input dispute-register.json
node scripts/phase379-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-dispute-resolution-performance-and-procedural-compliance-audit.mjs --input dispute-register.json --output phase379-report.json
node scripts/phase379-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-dispute-resolution-performance-and-procedural-compliance-audit.mjs --self-test
```

Exit codes: `0` for PASS/REVIEW and successful self-test; `2` for BLOCKED or invalid CLI usage. The injected `evaluate(input, nowValue)` API supports fixed-clock deterministic evaluation.

## Limitations and controls

- Read-only: no input files or application records are changed by evaluation.
- Dates without explicit timezone follow the JavaScript runtime's date parsing rules; use ISO 8601 timestamps with timezone offsets for portable results.
- Calendar-day elapsed durations are used; business calendars, pause periods, jurisdictional rules, and contractual tolling are not inferred.
- Missing or inaccurate source records can produce misleading metrics.
- A recorded milestone, timestamp, escalation, outcome, or appeal decision is not proof that the underlying action was validly performed.
- This audit does not assess legal merits, confidentiality, impartiality, evidence admissibility, or the substantive consistency of adjudications.
