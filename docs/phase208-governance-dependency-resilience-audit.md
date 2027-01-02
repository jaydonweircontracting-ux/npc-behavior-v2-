# Phase208 — Governance Control Dependency and Resilience Audit

## Purpose
Audit the dependency graph between governance controls, identify circular dependencies and single-point-of-failure exposure, and verify fallback and resilience evidence for critical controls.

## Inputs
- Dependency register: schema version 1, register ID, review timestamp, read-only attestation, unique active control IDs, directed dependency edges, owner and criticality per dependency, and omission counters.
- Observed health: dependency checks and availability counts per control; critical fallback test/availability/evidence; and independent resilience review and residual-risk approval where applicable.

Dependency edges must connect distinct known controls and be unique. The graph must be acyclic. Critical/high controls require a distinct registered fallback control with tested availability and digest-backed evidence. Controls with multiple downstream dependents require an explicit single-point-of-failure declaration, resilience plan, review, and named risk approver.

## Run
```bash
node --check scripts/phase208-governance-dependency-resilience-audit.mjs
node scripts/phase208-governance-dependency-resilience-audit.mjs --self-test
node scripts/phase208-governance-dependency-resilience-audit.mjs --register <dependencies.json> --observed <health.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover a valid graph, cycle detection, unavailable fallback, missing dependency ownership, omitted dependencies, mutation, and invalid self-fallback.

## Authority boundary
Success is `GOVERNANCE_DEPENDENCY_RESILIENCE_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_DEPENDENCY_RESILIENCE_BLOCKED`. The audit does not alter control registers, dependencies, production, or runtime state.
