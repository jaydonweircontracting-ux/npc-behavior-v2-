# Phase203 — Governance Audit Package Reproducibility

## Purpose
Verify that an audit evidence package is complete, digest-consistent, provenance-bound, and reproducible from a declared offline recipe.

## Input contract
Schema version 1 requires a fresh, read-only manifest with unique artifact IDs and paths. Every artifact declares SHA-256, byte length, source revision/path, and capture time. Observed artifacts must match the digest and size, be available and complete, and have matching provenance. Required artifacts must be present; missing and extra entries are blocked.

The manifest root digest is SHA-256 over the JSON serialization of the artifact identity/path/digest/size tuples sorted by artifact ID. A reproducibility recipe must declare toolchain, command, expected output digest, and no network dependency. A completed replay artifact must match the expected output digest.

## Run
```bash
node --check scripts/phase203-governance-audit-package-reproducibility.mjs
node scripts/phase203-governance-audit-package-reproducibility.mjs --self-test
node scripts/phase203-governance-audit-package-reproducibility.mjs --manifest <manifest.json> --artifacts <observed.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid replay, content corruption, unavailable artifact, omitted evidence, root-digest mismatch, replay mismatch, and mutation.

## Authority boundary
Success is `GOVERNANCE_AUDIT_PACKAGE_REPRODUCIBLE_READ_ONLY`; failures produce `GOVERNANCE_AUDIT_PACKAGE_BLOCKED`. This audit verifies evidence only and does not modify source artifacts, package contents, production, or runtime state.
