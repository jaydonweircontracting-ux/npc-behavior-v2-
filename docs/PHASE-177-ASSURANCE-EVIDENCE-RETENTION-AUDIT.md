# Phase177 — Assurance Evidence Retention, Archive Integrity and Retrieval Audit

## Purpose
Verify that continuous-assurance evidence remains hash-valid, immutable, retrievable, and retained for the required period. Preserve active legal holds and prevent this read-only audit from purging or deleting evidence.

## Inputs
- Clean, hash-bound Phase176 continuous-assurance trend report.
- Evidence catalog with unique identifiers, content digests, immutable storage object/version identifiers, creation dates and retention deadlines.
- Approved retention policy covering every evidence class, with two independent approvers.
- Archive retrieval checks, legal-hold register, two independent reviewers and explicit no-side-effect attestations.

## Required gates
1. Require the Phase176 report to have the exact clean status, zero findings and matching SHA-256.
2. Require a complete, unique, hash-bound evidence catalog; every record must identify immutable storage and a valid retention deadline.
3. Require approved policy rules for every evidence class, minimum retention periods, immutable archive tiers and distinct independent approvers.
4. Require a recent successful retrieval check for every catalog record, matching content digest, object ID and version ID.
5. Preserve active legal holds and block any purge/disposition of held evidence.
6. Keep expired records in review-required state; this audit never authorizes or executes purge.
7. Require two distinct independent reviewers and explicit declarations that the audit did not mutate records, change policy, delete evidence, execute purge, notify parties or write production/runtime state.

## Run
```bash
node --check scripts/phase177-assurance-evidence-retention-audit.mjs
node scripts/phase177-assurance-evidence-retention-audit.mjs --self-test
node scripts/phase177-assurance-evidence-retention-audit.mjs \
  --trendReport artifacts/phase176/continuous-assurance-trend-report.json \
  --evidenceCatalog artifacts/phase177/evidence-catalog.json \
  --retentionPolicy artifacts/phase177/retention-policy.json \
  --archiveEvidence artifacts/phase177/archive-retrieval-evidence.json \
  --out artifacts/phase177/assurance-evidence-retention-report.json
```

## Negative tests
The self-test blocks wrong Phase176 hash, missing retrieval, archive content hash mismatch, insufficient retention, legal-hold purge, and evidence deletion.

## Output and authority boundary
Clean output: `GOVERNANCE_ASSURANCE_EVIDENCE_RETENTION_VERIFIED_READ_ONLY`. Any failed gate returns `GOVERNANCE_ASSURANCE_EVIDENCE_RETENTION_BLOCKED`. The audit cannot mutate evidence, change retention policy, delete records or execute purge.

## Scope
Scripts and documentation only. No gameplay/runtime files or live evidence records are changed.
