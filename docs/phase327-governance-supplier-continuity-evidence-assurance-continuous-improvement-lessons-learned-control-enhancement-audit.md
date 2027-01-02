# Phase 327 — Supplier Continuity Evidence Assurance: Continuous Improvement, Lessons Learned, and Control Enhancement Audit

## Purpose
Audit whether supplier-continuity events and assurance findings are converted into recorded lessons, owned improvement actions, controlled changes, and evidenced effectiveness validation.

## Input contract
JSON root arrays:
- `lessonsLearned[]`: `id`, `sourceEventId`, `observedOutcome`, `rootCause`, `lesson`, `recordedBy`, `recordedOn`, `recommendedActionIds[]`.
- `improvementActions[]`: `id`, `title`, `owner`, `priority`, `dueDate`, `status` (planned | in_progress | completed | cancelled), `successMeasure`, `lessonIds[]`; completed actions also require `completionEvidence`, `validatedBy`, `validatedOn`.
- `controlChanges[]`: `id`, `controlId`, `changeDescription`, `changeOwner`, `approvalReference`, `implementedOn`, `validationMethod`, `status` (proposed | approved | implemented | validated | rejected), `implementationEvidence`, `validationDueDate`; validated changes require `effectivenessResult`, `validatedBy`, `validatedOn`.

Use ISO-8601 dates. References are checked only within the supplied register.

## Checks
1. Unique identifiers and required lesson/action/change metadata.
2. Bidirectional traceability between lessons and improvement actions.
3. Action ownership, due dates, valid status, and overdue detection.
4. Evidence and validator metadata for completed actions.
5. Control-change approval reference, implementation evidence, and validation plan.
6. Effectiveness result and validator/date for validated changes.
7. Overdue validation for implemented changes.

## Usage
```sh
node scripts/phase327-governance-supplier-continuity-evidence-assurance-continuous-improvement-lessons-learned-control-enhancement-audit.mjs --input improvement-register.json
node scripts/phase327-governance-supplier-continuity-evidence-assurance-continuous-improvement-lessons-learned-control-enhancement-audit.mjs --input improvement-register.json --output phase327-report.json
node scripts/phase327-governance-supplier-continuity-evidence-assurance-continuous-improvement-lessons-learned-control-enhancement-audit.mjs --self-test
```

## Exit codes
- `0`: PASS
- `1`: REVIEW
- `2`: BLOCKED or input/usage failure

## Assurance boundary
This structural audit does not independently establish root cause, evidence authenticity, control effectiveness, or supplier continuity. Authorized owners must review source records and validation results. The script is read-only against the input register; optional output contains only the report.

## Execution record
Scripts/docs-only. Runtime self-test, sample execution, Muse review, Actions, Pages deployment, and live application verification are NOT RUN unless separately evidenced.
