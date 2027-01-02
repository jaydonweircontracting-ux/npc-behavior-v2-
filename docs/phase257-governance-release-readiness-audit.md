# Phase257 — Governance Release Readiness, Artifact Promotion and Environment Parity Audit

## Purpose
Read-only structural audit of release candidates, immutable artifacts, environment configuration, promotion history, release gates and exceptions.

## Version 1 register
Root requires `schemaVersion: 1` and:
- `releases[]`: unique `id`, `version`, `candidate`, `owner`, `status`, Git `sourceRevision`, UTC `createdAt`, optional `readinessRecord`, optional `requiredGates[]`.
- `artifacts[]`: unique `id`, `releaseId`, `name`, `immutableReference`, `mediaType`, 64-hex `sha256`, UTC `builtAt`, `mutable` boolean.
- `environments[]`: unique `id`, `name`, `tier`, 64-hex `configDigest`.
- `promotions[]`: unique `id`, `releaseId`, `fromEnvironmentId`, `toEnvironmentId`, `actor`, `approvalReference`, `artifactId`, `artifactDigest`, UTC `promotedAt`, `result`.
- `gates[]`: unique `id`, `releaseId`, `gateName`, `reviewer`, `evidenceReference`, UTC `evaluatedAt`, `result`, optional `waiverExceptionId`.
- `exceptions[]`: unique `id`, `releaseId`, `reason`, `approvedBy`, `scope`, UTC `expiresAt`, `status`.

Release statuses: `draft`, `candidate`, `ready`, `promoted`, `rolled_back`, `cancelled`. Promotion results: `succeeded`, `failed`, `rolled_back`. Gate results: `pass`, `fail`, `waived`, `pending`. Exception statuses: `active`, `expired`, `revoked`.

## Checks
- Release identity, source revision and readiness record.
- Artifact immutability flag, digest shape, build time and release linkage.
- Environment tiers and configuration digest availability.
- Promotion traceability, source/target environments and artifact digest equality.
- Required gate completion and waiver-to-exception references.
- Exception rationale, approver, scope and expiry.
- Promoted releases require successful promotion evidence.

## Environment parity
This schema records environment configuration digests, but the evaluator does not infer parity from a digest's presence. A downstream comparison must establish which configuration components are expected to match and whether differences are approved.

## CLI
```sh
node scripts/phase257-governance-release-readiness-audit.mjs --input <register.json> [--output <report.json>]
node scripts/phase257-governance-release-readiness-audit.mjs --self-test
```
Exit codes: 0 PASS, 1 BLOCKED, 2 invalid invocation, path or JSON.

## Assurance boundary
The evaluator reads supplied JSON only. It does not fetch artifacts, recalculate hashes from artifact bytes, query environments, execute promotions, or validate approvals against an identity provider. PASS means supplied release records meet structural checks, not that a release is safe to deploy.
