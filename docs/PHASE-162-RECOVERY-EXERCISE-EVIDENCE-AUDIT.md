# Phase 162 — Recovery Exercise Evidence Audit

## Purpose
Audit a simulation-only disaster-recovery exercise against the Phase161 readiness report. Verify scenario coverage, evidence integrity, corrective-action ownership, independent retests, and review freshness. This phase audits evidence only; it does not run exercises or recovery actions.

## Required gates
1. Exact SHA-256 binding to a clean Phase161 readiness report.
2. Exercise scope and plan ID match the reviewed plan; simulation-only and non-production.
3. At least three required scenario types, each with unique identity, outcome, timestamp, evidence reference/hash, and simulation attestation.
4. Every failed or degraded scenario has an owned, dated corrective action with remediation evidence.
5. Closed actions have successful independent retests and closure approval.
6. Two independent, attested reviewers; review completed within 90 days.
7. No exercise execution, remediation, live restore, archive/backup/record mutation, notification, production write, or runtime mutation.

## Run
```bash
node --check scripts/phase162-recovery-exercise-evidence-audit.mjs
node scripts/phase162-recovery-exercise-evidence-audit.mjs --self-test
node scripts/phase162-recovery-exercise-evidence-audit.mjs --readinessReport artifacts/phase161/disaster-recovery-readiness-report.json --exerciseRecord artifacts/phase162/recovery-exercise-record.json --out artifacts/phase162/recovery-exercise-evidence-report.json
```

## Result
A clean audit returns `GOVERNANCE_RECOVERY_EXERCISE_EVIDENCE_VERIFIED_READ_ONLY`. Failed gates return `GOVERNANCE_RECOVERY_EXERCISE_EVIDENCE_BLOCKED` and a non-zero exit code.

## Negative tests
Wrong upstream hash, missing scenario coverage, unapproved plan, missing corrective action, failed retest, stale review, and attempted exercise execution must all be blocked.
