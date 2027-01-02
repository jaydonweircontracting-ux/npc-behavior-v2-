# Phase112 — Governance Archive Artifact Byte Verification

## Purpose
Go beyond Phase111's declared metadata and independently read every retained artifact listed in the manifest, comparing actual byte length and SHA-256 with the manifest. The verifier is read-only and rejects paths outside the repository root.

## Inputs
- Phase111 retention audit report with `GOVERNANCE_EVIDENCE_RETENTION_MANIFEST_ACCEPTED`.
- Exact Phase111 retention manifest and its matching report hash, policy ID and artifact count.
- Verification plan bound to both the exact Phase111 report and manifest hashes.
- One sample entry per manifest artifact, with unique artifact ID and repository-relative artifact path.
- `FULL_MANIFEST` sampling mode, timestamp and explicit read-only/no-mutation declarations.

## Validation
- Every manifest artifact is sampled exactly once.
- Each path resolves inside the repository root.
- Each file is readable and its actual SHA-256 and byte size match the corresponding manifest record.
- The plan and retention manifest are bound to the exact Phase111 report bytes.
- Archive, production and runtime mutation requests remain false.

## Run
```bash
node --check scripts/phase112-governance-artifact-byte-audit.mjs
node scripts/phase112-governance-artifact-byte-audit.mjs --self-test
node scripts/phase112-governance-artifact-byte-audit.mjs --retentionReport artifacts/phase111/retention-audit-report.json --manifest artifacts/phase111/retention-manifest.json --plan artifacts/phase112/byte-verification-plan.json --out artifacts/phase112/byte-verification-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_ARCHIVE_ARTIFACT_BYTES_VERIFIED` or `GOVERNANCE_ARCHIVE_ARTIFACT_BYTES_BLOCKED`. A verified result establishes that the sampled files' bytes match the supplied manifest at audit time. It does not prove future immutability, external archive durability or legal retention compliance. The tool never writes to sampled artifacts and performs no production, archive or runtime mutation.
