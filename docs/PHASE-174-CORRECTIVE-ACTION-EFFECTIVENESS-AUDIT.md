# Phase 174 — Corrective-Action Effectiveness and Recurrence Prevention Audit

## Purpose
Verify that corrective actions have demonstrably prevented recurrence, meet their acceptance criteria under independent testing, and are reopened when failures recur. This audit does not modify action records or execute tests.

## Required gates
1. Exact SHA-256 binding to a clean Phase173 learning report and the corrective-action register.
2. Every closed action has at least two distinct successful independent effectiveness runs, two distinct independent reviewers, hash-bound evidence and at least a 30-day observation window.
3. Any failed, regressed or recurrent test has a linked failure description and evidence, and the action is OPEN, IN_PROGRESS or REOPENED.
4. Open actions cannot claim verified effectiveness or closure.
5. Test IDs are unique, tests link to registered actions, and evidence/method/timestamps are complete.
6. Two independent reviewers attest to a recent read-only audit; no action/register mutation, notifications, execution, production writes or runtime mutation.

## Run
```bash
node --check scripts/phase174-corrective-action-effectiveness-audit.mjs
node scripts/phase174-corrective-action-effectiveness-audit.mjs --self-test
node scripts/phase174-corrective-action-effectiveness-audit.mjs --learningReport artifacts/phase173/post-incident-learning-report.json --actionRegister artifacts/phase173/corrective-action-register.json --effectivenessEvidence artifacts/phase174/effectiveness-tests.json --out artifacts/phase174/effectiveness-report.json
```

## Result
A clean audit returns `GOVERNANCE_CORRECTIVE_ACTION_EFFECTIVENESS_VERIFIED_READ_ONLY`; any failed gate returns `GOVERNANCE_CORRECTIVE_ACTION_EFFECTIVENESS_BLOCKED` with a non-zero exit code.

## Negative tests
The self-test blocks a wrong Phase173 hash, insufficient independent tests, a failed test without reopening, an open action falsely claimed effective, duplicate test IDs and mutation.
