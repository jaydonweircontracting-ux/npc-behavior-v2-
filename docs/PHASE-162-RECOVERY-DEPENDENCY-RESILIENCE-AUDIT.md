# Phase162 — Recovery Dependency and Critical-Path Resilience Audit

## Purpose
Independently assess whether the archive-recovery dependency inventory is complete, current, acyclic, and resilient to loss of any critical dependency. This is an evidence-only audit. It does not perform failover, alter production routing, modify dependencies, or restore archives.

## Inputs
- Phase161 recovery exercise review report (must be clean and byte-hash-bound).
- Dependency register containing unique dependency IDs, owners, criticality, dependency edges, evidence references and SHA-256 digests, validation timestamps, provider/failure-domain metadata, RTO/RPO targets, critical-path flags, and independent alternate-path evidence for critical dependencies.
- Phase162 outage exercise record containing one simulation per critical dependency, recovery outcomes and timings, critical recovery path/service coverage, recovery-role identities, independent reviewer attestations, and explicit non-mutation declarations.

## Required controls
1. Verify the Phase161 report's exact SHA-256 against the exercise record and require a clean Phase161 status.
2. Require a non-empty, unique dependency inventory. Every dependency must have an accountable owner, provider, failure-domain identifier, recognized criticality, resolvable dependency edges, a valid evidence digest, and validation evidence no older than 90 days. The valid self-test fixture supplies provider-a / region-a for the primary dependency and provider-b / region-b for its alternate.
3. Reject dependency cycles and dangling dependency references.
4. Require every critical dependency to appear on the declared critical recovery path and require the declared path to cover required recovery services.
5. Require every critical dependency to have an independently controlled alternate with a different provider and failure domain, a different custodian, hash-bound evidence, and successful validation/simulation.
6. Require exactly one successful outage simulation for every critical dependency. Simulated recovery and data-loss intervals must meet the dependency's RTO and RPO. Simulations must explicitly state that no live failover occurred.
7. Require at least two distinct independent reviewers. Reviewers must be separate from dependency owners, alternate custodians, and recovery-role identities.
8. Require the exercise to be recent and explicitly non-mutating: no failover, production routing change, dependency change, archive/record mutation, notification, production write, or runtime mutation.
9. Any missing, stale, inconsistent, unhashable, incomplete, or over-target evidence blocks the audit.

## CLI
```bash
node scripts/phase162-recovery-dependency-resilience-audit.mjs \
  --priorReport artifacts/phase161/recovery-exercise-review-report.json \
  --dependencyRegister artifacts/phase162/recovery-dependency-register.json \
  --exercise artifacts/phase162/recovery-dependency-exercise.json \
  --out artifacts/phase162/recovery-dependency-resilience-report.json

node scripts/phase162-recovery-dependency-resilience-audit.mjs --self-test
```

## Self-test negative coverage
The self-test includes a valid fixture and must block: missing alternate path, dependency cycle, incorrect Phase161 report hash, stale dependency validation, RTO breach, and live failover declaration.

## Output and authority boundary
A verified result is GOVERNANCE_RECOVERY_DEPENDENCY_RESILIENCE_VERIFIED_READ_ONLY. Any failed control yields GOVERNANCE_RECOVERY_DEPENDENCY_RESILIENCE_BLOCKED. The report records source hashes and findings. It is an audit result only; it grants no authority to change production, initiate failover, mutate evidence, or execute recovery.

## Scope
Scripts and documentation only. No gameplay/runtime files, production configuration, live archive, access grants, or operational dependency records are modified by this phase.
