# Phase 404 — Treatment Monitoring Cadence and Evidence Freshness

## Purpose
A deterministic, read-only audit of recurring monitoring plans attached to treatments. It checks cadence configuration, observation timeliness, evidence registration and freshness indicators. It evaluates supplied metadata only; it does not schedule work, contact owners, change treatment status or establish control effectiveness.

## Input schema
A UTF-8 JSON object may contain:
- `treatments`: records with `id`.
- `monitoringPlans`: `id`, `treatmentId`, `owner`, `status`, `enabled`, positive numeric `cadenceDays`, `startedAt`, and `nextDueAt`.
- `observations`: `id`, `planId`, `observedAt`, `observer`, `outcome`, and `evidenceRef`.
- `evidence`: `id`, `reference`, `capturedAt`, and `kind`.

Dates should be ISO-8601. The evaluator uses an injectable clock; CLI execution uses a fixed default date for reproducibility.

## Checks
1. Missing/duplicate treatment, plan, observation and evidence IDs.
2. Unknown treatment references and observation-to-plan references.
3. Missing plan owner/status, invalid cadence and invalid/future plan start.
4. Missing or pre-start next-due date for enabled plans.
5. Missing, future-dated or incomplete observations.
6. Enabled plans with no observations, overdue next-due dates, or observations older than the configured cadence.
7. Evidence registration, duplicate evidence references, invalid/future capture dates and missing evidence kind.
8. Closed plans that remain enabled.
9. Deterministic plan-level summary with latest observation, due date, overdue and stale indicators.

## Report and exit codes
The report includes `schemaVersion`, `phase`, `audit`, `readOnly`, `mutated`, `evaluatedAt`, `status`, `issues`, `summary`, and `plans`.
- `PASS`: no metadata issues found.
- `REVIEW`: review-level issues exist.
- `BLOCKED`: blocker-level identity or reference issues exist.
- Exit `0`: PASS; `1`: REVIEW; `2`: BLOCKED or invalid invocation.

## Usage
```sh
node scripts/phase404-governance-treatment-monitoring-cadence-and-evidence-freshness-audit.mjs --input register.json
node scripts/phase404-governance-treatment-monitoring-cadence-and-evidence-freshness-audit.mjs --input register.json --output report.json
node scripts/phase404-governance-treatment-monitoring-cadence-and-evidence-freshness-audit.mjs --self-test
```

## Limitations
A configured cadence and recorded observation do not prove that monitoring was performed competently or that evidence is authentic, sufficient, current for the underlying risk, or independently reviewed. Evidence references are metadata, not proof of content. The audit does not infer organizational capacity, alert recipients, escalation completion, treatment effectiveness, or risk acceptance. Operational monitoring remains outside this read-only utility.
