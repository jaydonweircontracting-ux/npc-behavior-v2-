# Phase 161 — Disaster-Recovery Readiness Audit

## Purpose
Validate that a disaster-recovery plan is documented, complete, independently reviewed, and bounded by explicit authority. This is a read-only governance audit. It does not authorize or perform recovery.

## Inputs
- A clean Phase160 evidence archive restore-drill report.
- A Phase161 recovery-readiness plan with a SHA-256 binding to the exact Phase160 report.

## Readiness gates
1. Phase160 report status, zero findings, and exact input hash.
2. Defined scenario/scope, complete inventory, mapped dependencies, and ordered prerequisite-backed steps.
3. Documented recovery-point and recovery-time objectives with basis and tested stakeholder communications.
4. Explicit recovery authority, distinct decision/author roles, independent approval, and two independent attestations.
5. Tested rollback procedure, reviewed abort conditions, and verified safe-stop behavior.
6. Independent readiness review within 90 days with all findings resolved.
7. Explicit proof that no recovery authorization, execution, production write, runtime mutation, external access, or notification occurred.

## Run
```bash
node --check scripts/phase161-disaster-recovery-readiness-audit.mjs
node scripts/phase161-disaster-recovery-readiness-audit.mjs --self-test
node scripts/phase161-disaster-recovery-readiness-audit.mjs --restoreReport artifacts/phase160/evidence-archive-restore-report.json --recoveryPlan artifacts/phase161/disaster-recovery-readiness-plan.json --out artifacts/phase161/disaster-recovery-readiness-report.json
```

## Result
A clean result is `GOVERNANCE_DISASTER_RECOVERY_READINESS_VERIFIED_READ_ONLY`. Any failed gate returns `GOVERNANCE_DISASTER_RECOVERY_READINESS_BLOCKED` and a non-zero exit. The audit itself never grants authority or executes a recovery action.

## Negative self-tests
Wrong Phase160 hash, incomplete plan, missing independent approval, untested rollback, stale review, and attempted recovery authorization must all be blocked.
