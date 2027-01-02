# Phase195 — Governance Evidence Provenance and Freshness Audit

## Purpose
Verify the integrity, freshness, provenance, completeness, and custody assertions for evidence used by governance reports. This is a read-only audit and does not repair, replace, export, or modify source evidence.

## Inputs and checks
The provenance register must be schema version 1, recently reviewed, and read-only. Its evidence manifest uses unique IDs and supplies a repository-relative evidence path, expected SHA-256, observation time, source owner/system, maximum age in hours, and collection method.

For each item the audit recomputes the file digest and checks source attribution, immutable-source attestation, freshness, completeness, truncation, supersession, and replay flags. Omitted or unverified evidence blocks the audit. All paths must remain inside the repository.

The runtime loader deliberately does not claim an immutable source: local filesystem evidence is marked `immutableSource: false`, so an independent trusted collector must provide immutable provenance attestation before a successful result can be produced. The exported `evaluate` function accepts independently collected provenance facts for that purpose.

## Run
```sh
node --check scripts/phase195-governance-evidence-provenance-audit.mjs
node scripts/phase195-governance-evidence-provenance-audit.mjs --self-test
node scripts/phase195-governance-evidence-provenance-audit.mjs --provenanceRegister <provenance-register.json> --out <report.json>
```

## Authority boundary
Successful output is `GOVERNANCE_EVIDENCE_PROVENANCE_VERIFIED_READ_ONLY`; otherwise output is `GOVERNANCE_EVIDENCE_PROVENANCE_BLOCKED`. The audit performs no record mutation, source modification, external export, notification, production write, or runtime mutation.
