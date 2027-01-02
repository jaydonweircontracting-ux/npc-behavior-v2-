# Phase 373 — Supplier Recovery Readiness Periodic Revalidation and Attestation

## Purpose
Read-only metadata audit for maintaining supplier recovery readiness between exercises. Covers review cadence, supplier attestations, evidence freshness, material changes, dependency changes, and revalidation triggers. It does not contact suppliers, inspect evidence contents, authenticate signatures, or prove operational recovery capability.

## Input
JSON object containing `suppliers[]` with:
- `supplierId`, `reviewCadenceDays`, `lastRevalidatedAt`, `readinessStatus`
- `attestation`: `signedBy`, `signerRole`, `signedAt`, `scope`, `evidenceRef`, `statement`
- `evidence[]`: `evidenceId`, `reference`, optional `expiresAt`, `lastVerifiedAt`
- `materialChanges[]`: `changeId`, `description`, `impactAssessed`, `revalidationRequired`, `revalidationStatus`
- `dependencies[]`: `dependencyId`, `owner`, `changedSinceLastReview`, `reviewedForImpact`

Attestation statement must be `NO_MATERIAL_CHANGE` or `CHANGES_DECLARED`. Dates must be parseable date/timestamp strings. Evidence references are identifiers only.

## Checks
1. Review cadence and last-revalidation freshness.
2. Attestation signer, role, scope, date, evidence reference, and explicit change declaration.
3. Evidence reference completeness, expiry, and verification freshness.
4. Material-change impact assessment and change-triggered revalidation.
5. Dependency ownership and impact review for changed dependencies.
6. Active readiness status despite blocker findings, prompting suspension/escalation review.

## Status and limitations
- `PASS`: no metadata issues detected.
- `REVIEW`: completeness or freshness gaps require human assessment.
- `BLOCKED`: overdue revalidation, expired evidence, invalid declarations, or unassessed material changes/dependencies exist.

A PASS is not certification. Evidence references and supplier declarations must be checked against source records and applicable contracts.

## Usage
```sh
node scripts/phase373-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-periodic-revalidation-and-attestation-audit.mjs --input readiness-register.json
node scripts/phase373-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-periodic-revalidation-and-attestation-audit.mjs --input readiness-register.json --output phase373-report.json
node scripts/phase373-governance-supplier-continuity-evidence-assurance-supplier-recovery-readiness-periodic-revalidation-and-attestation-audit.mjs --self-test
```
Exit codes: `0` PASS, `1` REVIEW, `2` BLOCKED or usage/input failure. Self-tests are included but not run automatically.
