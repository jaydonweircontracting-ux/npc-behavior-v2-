# Phase220 — Governance Evidence Recovery Readiness Audit

## Purpose
Verify critical evidence-bearing services have documented recovery ownership, isolated backup locations, approved recovery objectives, and recent independently witnessed exercises. The audit evaluates evidence only; it never performs a restore.

## Inputs
- Service inventory: schema version 1, unique service IDs, criticality, data classification, inventory digest, explicit recovery requirement, zero missing count, and read-only attestation.
- Recovery plan register: unique plan IDs, service references, distinct primary and backup owners, positive RTO and nonnegative RPO, isolated backup location and boundary, explicit prohibition on production restore, approval/evidence references and digest.
- Exercise register: plan-bound digest, exercise evidence digest/reference, successful completion within 180 days, observed RTO/RPO within objectives, independent witness, and explicit attestations that production data was not accessed and no production restore was performed.

## Run
```bash
node --check scripts/phase220-governance-evidence-recovery-readiness-audit.mjs
node scripts/phase220-governance-evidence-recovery-readiness-audit.mjs --self-test
node scripts/phase220-governance-evidence-recovery-readiness-audit.mjs --services <services.json> --plans <plans.json> --exercise <exercise.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover missing plans, concentrated ownership, stale exercises, breached recovery objectives, digest mismatch, attempted production restore, and register mutation.

## Authority boundary
Read-only evidence assessment only. No backup restoration, production-data access, production write, notification, approval, register mutation, or runtime mutation occurs. Success is `GOVERNANCE_EVIDENCE_RECOVERY_READINESS_VERIFIED_READ_ONLY`; failures are blocked.
