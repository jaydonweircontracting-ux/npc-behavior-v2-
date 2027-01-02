# Phase238 — Governance Evidence Source Authenticity and External Reference Resolution Coverage Audit

## Purpose
Read-only validation of registered evidence sources and supplied external-reference verification records. The audit measures coverage and checks source references, authority trust membership, allowed URI schemes, verifier independence, verification freshness, and resolved-object digest agreement.

## Inputs
All registers require `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.

- Evidence: `id`, optional `ownerId`, `requesterId`, `approverId`.
- Sources: `id`, absolute `reference`, `authorityId`, `expectedDigest`.
- Verifications: `id`, `evidenceId`, `sourceId`, `status`, `verifierId`, `checkedAt`, `resolvedDigest`, `reference`.
- Policy rules: `requireVerificationForEveryEvidence`, `requireIndependentVerifier`, `allowedSchemes`, `trustedAuthorityIds`, `maxVerificationAgeHours`.

## Run
```sh
node scripts/phase238-governance-evidence-source-authenticity-audit.mjs --self-test
node scripts/phase238-governance-evidence-source-authenticity-audit.mjs --evidence governance/phase238-evidence.json --sources governance/phase238-sources.json --verifications governance/phase238-verifications.json --policy governance/phase238-policy.json --now 2027-01-01T12:00:00Z --out reports/phase238-audit.json
```

Exit codes: 0 no blocking findings, 2 blocked audit, 1 input/execution error. Input/output paths are restricted to the repository.

## Assurance boundary
The utility validates the supplied verification register; it does not make network requests, resolve external URLs, authenticate a source authority, or independently retrieve content. A VERIFIED status is an assertion in the supplied data. Digest equality is consistency evidence, not proof of source authenticity. Keep actual resolver logs, trusted-key validation, syntax checks, self-tests, independent review, and deployment evidence separate.
