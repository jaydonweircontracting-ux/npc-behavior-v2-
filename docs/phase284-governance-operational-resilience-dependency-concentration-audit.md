# Phase284 — Governance Operational Resilience, Service Dependency Mapping and Concentration Risk Assurance Audit

## Purpose
Read-only audit of dependency-register completeness, dependency integrity, fallback coverage, concentration exposure, geographic exposure, and review accountability.

## Input
JSON object containing a `dependencies` array. Required fields per record: `id`, `name`, `owner`, `criticality` (`critical|high|medium|low`), `dependencies` (array), `singlePointOfFailure` (boolean), `fallback`, and `lastReviewedAt` (parseable date). Optional evidence: `concentrationRisk`, `mitigation`, `geographicDependency`, `region`, `substitutability`, and `contingency`. References may be IDs or objects with an `id`.

## Checks
- Required fields, unique IDs, and criticality vocabulary.
- Dependency references resolve within the supplied register.
- Single points of failure and critical/high dependencies have fallback coverage.
- High concentration risk has a mitigation plan.
- Geographic dependencies identify a region.
- Non-substitutable dependencies have a contingency.
- Review dates are parseable.

## Usage
```sh
node scripts/phase284-governance-operational-resilience-dependency-concentration-audit.mjs --input dependency-register.json
node scripts/phase284-governance-operational-resilience-dependency-concentration-audit.mjs --input dependency-register.json --output dependency-audit.json
node scripts/phase284-governance-operational-resilience-dependency-concentration-audit.mjs --self-test
```

## Results
`PASS` means no findings; `REVIEW` means findings without blockers; `BLOCKED` means at least one blocker. Exit codes: 0 for PASS/REVIEW, 1 for BLOCKED, 2 for invocation or input errors.

## Assurance boundary
Static register-quality audit only. It does not discover infrastructure, validate contracts, test failover, establish actual concentration exposure, or certify resilience. Accountable owners must independently verify evidence.
