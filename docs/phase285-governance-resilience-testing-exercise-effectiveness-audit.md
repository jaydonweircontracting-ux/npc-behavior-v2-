# Phase285 — Governance Resilience Testing, Exercise Effectiveness and Corrective-Action Assurance Audit

## Purpose
Read-only review of resilience exercise records to assess planning quality, objective coverage, evidence, outcomes, retesting, and remediation follow-through.

## Input schema
Supply a JSON object with an `exercises` array. Each exercise requires `id`, `name`, `scope`, `owner`, `plannedAt`, `status`, `objectives` (non-empty array), and `evidence` (array). Optional fields include `completedAt`, `outcome`, `correctiveActions`, `retestRequired`, `retestDueAt`, `overdue`, `recoveryObjectivesValidated`, and `participants`.

## Checks
- Required metadata, unique exercise IDs, and measurable objectives.
- Evidence links are present.
- Completed exercises include completion date and outcome.
- Failed or partial outcomes include corrective actions.
- Required retests have due dates.
- Overdue incomplete exercises are flagged.
- Critical-service exercises validate recovery objectives.
- Participant data, when supplied, is an array.

## Usage
```sh
node scripts/phase285-governance-resilience-testing-exercise-effectiveness-audit.mjs --input exercise-register.json
node scripts/phase285-governance-resilience-testing-exercise-effectiveness-audit.mjs --input exercise-register.json --output exercise-audit.json
node scripts/phase285-governance-resilience-testing-exercise-effectiveness-audit.mjs --self-test
```

## Results
`PASS` indicates no findings; `REVIEW` indicates findings without blockers; `BLOCKED` indicates at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation or input errors.

## Assurance boundary
This checks supplied records only. It does not execute exercises, independently validate evidence, measure actual recovery performance, or certify that corrective actions are effective. Owners must verify source evidence and retest results.
