# Phase221 — Governance Dependency and Supply-Chain Assurance Audit

## Purpose
Verify inventoried software dependencies are pinned and reproducible, artifact-bound assessments are current, provenance and signatures are verified, vulnerability exposure is within policy, and licenses are approved.

## Inputs
- Dependency inventory: unique IDs, names, exact versions, approved source, artifact SHA-256, owner, criticality, pinned version, declared transitive dependencies, zero missing count, and read-only attestation.
- Assessment register: unique assessment IDs, dependency reference, matching artifact digest, assessment digest/evidence, review within 90 days, zero critical/high/unresolved-exploited vulnerabilities, approved license, verified provenance/signature/source integrity, independent reviewer, zero missing count, and read-only attestation.
- Policy register: current vulnerability policy, approved source allowlist, policy digest, zero missing count, and read-only attestation.

## Run
```bash
node --check scripts/phase221-governance-dependency-assurance-audit.mjs
node scripts/phase221-governance-dependency-assurance-audit.mjs --self-test
node scripts/phase221-governance-dependency-assurance-audit.mjs --inventory <inventory.json> --assessments <assessments.json> --policy <policy.json> --out <report.json>
```

All file paths must remain inside the repository. Self-tests cover artifact digest mismatch, stale review, critical vulnerability exposure, denied license, unverified provenance, owner self-review, and an unpinned dependency.

## Authority boundary
This is a read-only evidence audit. It does not access the network, install/update/remove dependencies, approve licenses, remediate vulnerabilities, or write production/runtime state. Success is `GOVERNANCE_DEPENDENCY_ASSURANCE_VERIFIED_READ_ONLY`; failures are blocked.
