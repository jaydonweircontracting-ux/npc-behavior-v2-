# Phase 169 — Corrective-Action Evidence Continuity Audit

## Purpose
Verify retention, integrity, independent retrieval and traceability of the evidence supporting Phase168 corrective-action effectiveness. Read-only; does not modify manifests or evidence.

## Required gates
1. Clean Phase168 report bound by exact SHA-256.
2. Unique evidence manifest entries linked to action IDs, with evidence hashes and timestamps.
3. Every item has an approved retention class, future retention expiry, immutability, custodian, storage location and access policy.
4. Independent recent retrieval receipt for every item, with matching SHA-256.
5. No untracked, expired or missing evidence; any declared exception must be owned, reviewed and unexpired.
6. Two independent reviewers and explicit no-mutation/no-execution attestations.

## Run
```bash
node --check scripts/phase169-corrective-action-evidence-continuity-audit.mjs
node scripts/phase169-corrective-action-evidence-continuity-audit.mjs --self-test
node scripts/phase169-corrective-action-evidence-continuity-audit.mjs --effectivenessReport <phase168-report.json> --evidenceManifest <manifest.json> --retentionEvidence <retention-evidence.json> --out <report.json>
```

## Results
Pass: `GOVERNANCE_CORRECTIVE_ACTION_EVIDENCE_CONTINUITY_VERIFIED_READ_ONLY`.
Block: `GOVERNANCE_CORRECTIVE_ACTION_EVIDENCE_CONTINUITY_BLOCKED`.

Self-tests cover a valid evidence set, wrong upstream hash, missing retrieval receipt, expired retention and mutation attempt.
