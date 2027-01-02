# Phase274 — Governance Software Supply Chain, Dependency Provenance and Build Integrity Assurance Audit

## Purpose

A read-only audit of a supplied software supply-chain evidence register. It checks dependency inventory and pinning, license review, vulnerability disposition, SBOM and provenance references, artifact digests and signatures, build identity and attestations, release approvals, deployed-digest consistency, security gates, and exception expiry.

The tool does not query package registries, vulnerability databases, CI providers, signing services, or deployment systems. It does not build, sign, approve, or deploy artifacts.

## Run

```sh
node scripts/phase274-governance-software-supply-chain-build-integrity-audit.mjs --self-test
node scripts/phase274-governance-software-supply-chain-build-integrity-audit.mjs --input <register.json>
node scripts/phase274-governance-software-supply-chain-build-integrity-audit.mjs --input <register.json> --output <report.json>
```

Paths must resolve inside the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage, path, or JSON parsing error.

## Register structure

- `components[]`: `id`, `name`, `version`, `source`, `direct`, `versionPinned`, `licenseReviewed`, `vulnerabilityStatus`, optional `vulnerabilityDispositionRef`, optional `exception` with `approver` and `expiresAt`
- `artifacts[]`: `id`, `digest` (SHA-256 formatted as `sha256:<64 hex characters>`), `buildId`, `sbomRef`, `provenanceRef`, `signed`, `signatureRef`
- `builds[]`: `id`, `sourceRevision`, `builderIdentity`, `completedAt`, `attestationVerified`, `attestationRef`, `workflowTrusted`
- `releases[]`: `id`, `artifactId`, `approver`, `approvedAt`, `securityGatePassed`, optional `deployedDigest`
- `exceptions[]`: `id`, `scope`, `owner`, `approver`, `rationale`, `expiresAt`

Evidence references are identifiers only. The audit does not retrieve or authenticate the referenced documents, attestations, signatures, SBOMs, or provenance statements.

## Checks

The audit flags empty or duplicate component/artifact/build identifiers; missing dependency coordinates and source; unpinned direct dependencies; missing license review; high/critical vulnerability findings without disposition; invalid or expired component exceptions; missing or malformed artifact SHA-256 digests; absent build links, SBOMs, provenance, or signatures; builds without source revision, builder identity, timestamp, trusted workflow, or verified attestation; artifacts linked to unknown builds; releases linked to unknown artifacts; missing release approvals; failed security gates; deployed digest mismatches; and incomplete or expired supply-chain exceptions.

Any critical or high finding produces BLOCKED. Medium findings are reported but do not independently block the result.

## Output and assurance boundary

The report includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation timestamp, record counts, severity counts, and stable issue codes. PASS means only that the supplied register passed these programmed checks. It does not prove dependency completeness, absence of vulnerabilities, cryptographic validity, provenance authenticity, or that the deployed artifact matches production reality.

The self-test contains a clean fixture and a deliberately incomplete negative fixture. It must be run independently before reporting a test result. No runtime files, production systems, or deployment configuration are modified.
