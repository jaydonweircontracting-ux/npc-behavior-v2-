# Phase 408 — Evidence Provenance, Custody Chain and Integrity Metadata Audit

## Purpose
A deterministic, read-only audit of evidence-register provenance fields, declared SHA-256 digest format, predecessor links, and custody-event metadata. It checks the integrity of the recorded chain structure; it does not read or hash the underlying evidence payloads.

## Input
UTF-8 JSON object:
- `evidence`: records with `id`, `sourceSystem`, `collectedBy`, `collectedAt`, `sha256`, `mediaType`, `storageRef`; optional `chainIndex` and `previousEvidenceId`.
- `custodyEvents`: records with `id`, `evidenceId`, `actor`, `action`, `at`, and `locationRef`.

Dates should be ISO-8601. The evaluator accepts an explicit clock; CLI execution uses 2027-01-02T00:00:00Z.

## Checks
1. Missing/duplicate evidence and custody-event IDs.
2. Missing source, collector, media type, storage reference, actor, action or location/system reference.
3. Invalid/future collection and custody timestamps.
4. SHA-256 field format (64 hexadecimal characters) and duplicate digest references.
5. Missing or unknown predecessor links, self-links, collection-time reversals and chain-index gaps.
6. Evidence records without custody history.
7. Custody events referencing unknown evidence records.

## Report and exit codes
The report includes read-only/mutation flags, evaluation time, status, issues, summary counts and per-evidence chain metadata.
- `PASS`: no metadata issues found.
- `REVIEW`: review-level issues exist.
- `BLOCKED`: identity or referential-integrity blockers exist.
- Exit `0`: PASS; `1`: REVIEW; `2`: BLOCKED or invalid invocation.

## Usage
```sh
node scripts/phase408-evidence-provenance-custody-chain-integrity-audit.mjs --self-test
node scripts/phase408-evidence-provenance-custody-chain-integrity-audit.mjs --input evidence-register.json
node scripts/phase408-evidence-provenance-custody-chain-integrity-audit.mjs --input evidence-register.json --output report.json
```

## Limitations
A valid-looking SHA-256 string is not proof that it matches the stored payload. This audit does not fetch storage objects, recompute digests, validate signatures, authenticate custodians, enforce immutable storage, prove chain-of-custody events occurred, or establish evidence admissibility. Those require storage access, cryptographic verification and operational controls outside this metadata-only script.
