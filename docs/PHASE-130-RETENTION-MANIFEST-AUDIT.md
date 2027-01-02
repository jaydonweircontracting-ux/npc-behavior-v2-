# Phase130 — Append-Only Retention Manifest Audit

## Purpose
Verify that a proposed retention manifest exactly references the Phase129 evidence-chain seal and its five Phase124–128 report hashes. Check custody separation, retention dates, and append-only/no-delete controls. This phase does not write to an archive.

## Inputs
- The output carries the exact Phase129 status as `phase129Status` for downstream custody handoff validation.
- Clean Phase129 seal report with exact SHA-256 binding.
- Matching chain ID, seal hash, authorization, packet, and policy identifiers.
- Exactly five unique entries for Phase124–128, each with matching report hash, artifact reference, media type, retention class, and immutable flag.
- Separate EVIDENCE_CUSTODIAN and INDEPENDENT_RETENTION_AUDITOR attestations.
- Current retention window and explicit append-only, no-overwrite, no-delete, no-mutation settings.
- Explicit false archive-write, execution, renewal, production-write, and runtime flags.

## Run
```bash
node --check scripts/phase130-retention-manifest-audit.mjs
node scripts/phase130-retention-manifest-audit.mjs --self-test
node scripts/phase130-retention-manifest-audit.mjs --sealReport artifacts/phase129/evidence-chain-seal.json --manifest artifacts/phase130/retention-manifest.json --out artifacts/phase130/retention-manifest-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RETENTION_MANIFEST_VERIFIED_NOT_WRITTEN` or `GOVERNANCE_RETENTION_MANIFEST_BLOCKED`. Verification does not write, upload, overwrite, delete, or mutate an archive. It is not execution permission or a trusted timestamp/signature.
