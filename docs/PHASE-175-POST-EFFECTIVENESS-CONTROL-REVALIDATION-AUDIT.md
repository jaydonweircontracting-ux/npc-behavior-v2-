# Phase 175 — Post-Resilience Sustained-Control Revalidation Audit

## Purpose
Verify that controls associated with corrective actions remain effective after Phase174 resilience review. This phase requires independent re-performance, fresh evidence and explicit follow-up for failed or stale controls. It does not modify control records or execute tests.

## Required gates
1. Exact SHA-256 binding to a clean Phase174 report and the current control register.
2. Every control has at least two distinct, recent, independent successful revalidation runs performed after corrective-action resilience review.
3. Each run identifies its reviewer, method, objective result and hash-bound evidence.
4. Failed, regressed, stale or missed revalidation is visible and has an owner, future due date and hash-bound follow-up evidence.
5. Run IDs are unique and every run links to a registered control.
6. Two independent reviewers attest to a recent read-only audit; no control/register mutation, alerts, execution, production writes or runtime mutation.

## Run
```bash
node --check scripts/phase175-post-effectiveness-control-revalidation-audit.mjs
node scripts/phase175-post-effectiveness-control-revalidation-audit.mjs --self-test
node scripts/phase175-post-effectiveness-control-revalidation-audit.mjs --resilienceReport artifacts/phase174/control-resilience-report.json --controlRegister artifacts/phase174/resilient-control-register.json --revalidationEvidence artifacts/phase175/control-revalidation-evidence.json --out artifacts/phase175/control-revalidation-report.json
```

## Result
A clean audit returns `GOVERNANCE_POST_EFFECTIVENESS_CONTROLS_REVALIDATED_READ_ONLY`; any failed gate returns `GOVERNANCE_POST_EFFECTIVENESS_CONTROLS_REVALIDATION_BLOCKED`.

## Negative tests
The self-test blocks a wrong Phase174 hash, only one revalidation, a failed control test, duplicate run IDs and mutation.
