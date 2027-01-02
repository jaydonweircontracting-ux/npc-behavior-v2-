# Phase 355 — Supplier Continuity Evidence Assurance: Incident Exercises, Tabletop Testing, and Continuous Improvement

## Purpose

Audit the governance metadata for exercises intended to validate security incident response and supplier continuity. The checks cover exercise planning, scenario scope, participant roles, success criteria, execution evidence, response and recovery measurements, findings, escalation, corrective actions, retesting and effectiveness review.

This is a read-only register audit. It does not conduct an exercise, inspect source evidence, measure actual system response, or establish that a supplier can meet recovery objectives.

## Input schema

Provide a JSON object with optional arrays:

- `exercisePlans[]`: `id`, `scenario`, `objective`, `owner`, `scope`, `plannedAt`, `exerciseType`, `successCriteria`, `participantRoles`, `riskAssessmentRef`.
- `exercises[]`: `id`, `planId`, `conductedAt`, `facilitator`, `attendeesRef`, `scenarioVersion`, `outcome`, `debriefRef`, `responseTimeMinutes`, `recoveryTimeMinutes`, `result`, `followUpReviewAt`.
- `exerciseFindings[]`: `id`, `exerciseId`, `description`, `severity`, `evidenceRef`, `owner`, `critical`, `escalationRef`.
- `improvementActions[]`: `id`, `findingId`, `owner`, `remediation`, `dueAt`, `status`, `effectivenessTestRef`, `retestRequired`, `retestExerciseId`.

Use stable identifiers, ISO-8601 dates, and references to controlled exercise, observation, approval, remediation and retest records.

## Checks

1. Exercise plans identify scenario, objectives, scope, accountable owner, planned date, exercise type, participant roles, success criteria and risk assessment.
2. Executed exercises link to a plan and record facilitator, date, attendance, scenario version, outcome and debrief.
3. Optional response/recovery time measurements must be non-negative.
4. Failed exercises require a scheduled follow-up review or retest.
5. Findings link to exercises and record description, severity, evidence and owner; critical findings require escalation evidence.
6. Improvement actions link to findings, specify remediation, owner, due date and status; overdue actions are blocked.
7. Closed actions require effectiveness evidence. Required retests must link to a known exercise.

## Run

```sh
node scripts/phase355-governance-supplier-continuity-evidence-assurance-incident-exercise-tabletop-testing-continuous-improvement-audit.mjs --input register.json
node scripts/phase355-governance-supplier-continuity-evidence-assurance-incident-exercise-tabletop-testing-continuous-improvement-audit.mjs --input register.json --output report.json
node scripts/phase355-governance-supplier-continuity-evidence-assurance-incident-exercise-tabletop-testing-continuous-improvement-audit.mjs --self-test
```

## Status and exit codes

- `PASS`: no findings from the implemented metadata checks.
- `REVIEW`: incomplete planning, execution or evidence metadata needs human review.
- `BLOCKED`: blockers exist, such as unresolved exercise links, critical un-escalated findings, overdue actions or unverified closure.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED.

## Limitations

A register cannot prove that an exercise occurred as described, participants performed their roles, measurements were accurate, or remediation was effective. Verify source artifacts and repeat tests independently. Define scenario frequency, sample coverage, response-time targets and recovery objectives using organizational risk appetite, contractual commitments, applicable requirements and supplier criticality. A passing report is not certification of operational resilience.
