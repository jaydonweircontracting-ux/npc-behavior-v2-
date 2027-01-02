# Phase 173 — Independent Post-Incident Learning and Corrective-Action Audit

## Purpose
Verify independent post-incident reviews, recurrence-pattern analysis, review-SLA accounting and traceable corrective-action ownership after Phase172. This is an evidence audit only; it does not create or change incidents, reviews, corrective actions, notifications or production state.

## Required gates
1. Exact SHA-256 binding to a clean Phase172 report and the incident register.
2. Every closed incident has a timely, independently attested review with root cause, impact, lessons learned and hash-bound evidence.
3. Recurrence patterns reference known incidents, have unique IDs and hash-bound supporting evidence.
4. Every actionable recurrence pattern links to one owned corrective action with acceptance criteria, evidence and a future due date.
5. Closed corrective actions include independently reviewed, hash-bound effectiveness evidence.
6. Review-SLA counts reconcile with the incident register; overdue reviews block.
7. Two independent reviewers attest to a recent read-only audit; no mutation, notifications, execution, production writes or runtime mutation.

## Run
```bash
node --check scripts/phase173-post-incident-learning-audit.mjs
node scripts/phase173-post-incident-learning-audit.mjs --self-test
node scripts/phase173-post-incident-learning-audit.mjs --incidentDriftReport artifacts/phase172/monitoring-incident-drift-report.json --incidentRegister artifacts/phase172/incident-register.json --reviewEvidence artifacts/phase173/post-incident-learning-evidence.json --out artifacts/phase173/post-incident-learning-report.json
```

## Result
A clean audit returns `GOVERNANCE_POST_INCIDENT_LEARNING_VERIFIED_READ_ONLY`. Any failed gate returns `GOVERNANCE_POST_INCIDENT_LEARNING_BLOCKED` with a non-zero exit code.

## Negative tests
The self-test blocks a wrong Phase172 hash, missing post-incident review, unlinked recurrence, missing corrective action, closed action without independent effectiveness evidence, overdue review SLA and attempted mutation.
