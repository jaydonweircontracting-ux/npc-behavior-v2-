# Phase163 — Recovery Readiness Revalidation and Drift Detection Audit

## Purpose
Revalidate the Phase162 archive-recovery dependency baseline and detect changes to dependency ownership, criticality, provider/failure domain, dependency edges, RTO/RPO targets, alternate paths, evidence integrity, recovery roles, or readiness status. This phase is read-only and does not apply remediation.

## Inputs
- Clean, hash-bound Phase162 recovery dependency resilience report.
- Baseline dependency register used by Phase162.
- Current dependency register.
- Revalidation record with a current check for every dependency, independent reviewer attestations, drift inventory, recovery-role and alternate-custodian confirmation, and explicit non-mutation declarations.

## Required controls
1. Verify the exact Phase162 report hash and require its clean verified status.
2. Require baseline and current dependency inventories to contain the same non-empty set of unique IDs.
3. Compare owner, criticality, provider, failure domain, dependency edges, RTO/RPO, and alternate identity/provider/failure-domain fields. Any change blocks the no-drift result.
4. Require one fresh (30 days or less), evidence-hash-bound PASS revalidation per dependency.
5. For critical dependencies, confirm recovery roles, alternate custodians, alternate paths, and RTO/RPO targets remain valid.
6. Require a complete drift register with zero drift items and zero unresolved drift.
7. Require at least two distinct independent reviewers and a revalidation completed within 30 days.
8. Require explicit non-mutation: no register, role, target, alternate-path, archive, or evidence changes; no notifications, production writes, or execution.
9. Any changed, missing, stale, incomplete, or inconsistent evidence blocks the no-drift status. Drift is reported, not repaired.

## CLI
```bash
node scripts/phase163-recovery-readiness-drift-audit.mjs \
  --priorReport artifacts/phase162/recovery-dependency-resilience-report.json \
  --baselineRegister artifacts/phase162/recovery-dependency-register.json \
  --currentRegister artifacts/phase163/current-recovery-dependency-register.json \
  --revalidation artifacts/phase163/recovery-readiness-revalidation.json \
  --out artifacts/phase163/recovery-readiness-drift-report.json

node scripts/phase163-recovery-readiness-drift-audit.mjs --self-test
```

## Self-test negative coverage
A valid fixture is paired with negative cases for unresolved drift, stale revalidation, an incorrect Phase162 report hash, changed RTO, and a missing dependency revalidation.

## Output and authority boundary
A clean result is GOVERNANCE_RECOVERY_READINESS_REVALIDATED_NO_DRIFT. Any failed control yields GOVERNANCE_RECOVERY_READINESS_DRIFT_BLOCKED. The audit cannot authorize or apply remediation, change dependency registers or roles, perform failover, or execute recovery.

## Scope
Scripts and documentation only. No gameplay/runtime files, production configuration, archive contents, or operational dependency records are modified.
