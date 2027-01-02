# Phase174 — Sustained-Control Resilience and Fallback Exercise Audit

## Purpose
Audit evidence that critical sustained controls have independent, operationally proven fallback paths and have met their recovery-time and recovery-point objectives in recent exercises. This is a read-only evidence audit. It does not run tests, invoke failover, change controls, or mutate production/runtime state.

## Inputs
- Clean, hash-bound Phase173 incident-resolution report.
- Unique register of HIGH/CRITICAL controls with primary and fallback ownership/dependencies, recovery objectives, and fallback evidence.
- Exercise records with results, execution identity, independent witness, recovery time, data-loss measurement, and evidence digests.
- Owned follow-up and retest evidence for non-passing exercises.
- Two independent reviewer attestations and explicit no-side-effect declarations.

## Required controls
1. Bind the clean Phase173 report and control register by exact SHA-256.
2. Require every registered critical control to have a recent passing exercise.
3. Verify measured recovery time and data loss do not exceed the control's RTO/RPO limits.
4. Require unique exercise IDs, registered control links, and distinct executor/witness identities with witness attestation.
5. Require failed or partial exercises to have an owned, time-bounded follow-up and evidence-backed retest plan.
6. Require fallback dependency and ownership to be distinct from the primary path, with tested evidence.
7. Require two distinct independent reviewers, a review no older than 30 days, and explicit read-only/no-failover declarations.

## CLI
```bash
node scripts/phase174-control-resilience-audit.mjs \
  --resolutionReport artifacts/phase173/monitoring-incident-resolution-report.json \
  --controlRegister artifacts/phase174/resilient-control-register.json \
  --resilienceEvidence artifacts/phase174/control-resilience-evidence.json \
  --out artifacts/phase174/control-resilience-report.json

node scripts/phase174-control-resilience-audit.mjs --self-test
```

## Self-test negative coverage
Valid fixture plus negative cases for wrong Phase173 hash, missing exercise, RTO breach, dependent fallback, executor acting as witness, and failover mutation.

## Output and authority boundary
Clean output: `GOVERNANCE_CONTROL_RESILIENCE_VERIFIED_READ_ONLY`. Any failed control returns `GOVERNANCE_CONTROL_RESILIENCE_BLOCKED`. This audit does not execute resilience exercises, invoke failover, mutate controls/registers, notify parties, or write production/runtime state.

## Scope
Scripts and documentation only. No gameplay/runtime files or live governance records are changed.
