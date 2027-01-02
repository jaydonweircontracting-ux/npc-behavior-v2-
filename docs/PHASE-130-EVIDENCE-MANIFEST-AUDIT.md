# Phase130 — Evidence Chain Reproducibility Manifest Audit

## Purpose
Verify a complete inventory of the Phase129 evidence-chain inputs. Every manifest SHA-256 must match both the current file bytes and the corresponding hash embedded in the Phase129 report. The manifest is an integrity inventory, not a digital signature or trust attestation.

## Inputs
- Phase129 report with `GOVERNANCE_PHASE123_128_EVIDENCE_CHAIN_CONTINUOUS_NOT_EXECUTED`.
- Manifest JSON with a unique `manifestId`, `phase129ReportSha256`, `phase129Status`, `phase129SourceHashes`, and exactly eleven `entries`.
- Each entry contains a required key, repository-relative path, and SHA-256. Required keys: packet123, authorization124, report124, plan125, report125, review126, report126, gatePacket127, report127, decision128, report128.

## Run
```bash
node --check scripts/phase130-evidence-manifest-audit.mjs
node scripts/phase130-evidence-manifest-audit.mjs --self-test
node scripts/phase130-evidence-manifest-audit.mjs --chainReport artifacts/phase129/evidence-chain-report.json --manifest artifacts/phase130/evidence-manifest.json --out artifacts/phase130/evidence-manifest-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_EVIDENCE_CHAIN_MANIFEST_VERIFIED_NOT_SIGNED` or `GOVERNANCE_EVIDENCE_CHAIN_MANIFEST_BLOCKED`. VERIFIED means the inventory is complete and its hashes match the supplied files and Phase129 report. No signature is generated; no release, execution, renewal, archive mutation, deletion, deployment, or runtime action occurs.
