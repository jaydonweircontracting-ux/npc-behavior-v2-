# Phase227 — Governance Assurance Evidence Lineage and Retention Audit

## Purpose
Read-only verification of evidence provenance, cross-register lineage, access attestations, retention policy, supersession, and disposition. This phase does not copy, alter, delete, export, or grant access to evidence.

## Registers
Each input JSON register must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Evidence**: `items[]` containing `evidenceId`, `evidenceRef`, `evidenceDigest`, `sourceRef`, `sourceDigest`, `createdAt`, and `classification`. Optional `supersededBy`, `dispositionRef`, `dispositionDigest`, and `disposedAt`.
- **Links**: `items[]` containing unique `linkId`, `evidenceId`, `sourceType`, `sourceId`, and `sourceDigest`. The link digest must match the evidence record's source digest.
- **Access**: `items[]` containing `evidenceId`, `actorId`, action (REGISTERED/READ/EXPORTED/SUPERSEDED/DISPOSED), timestamp `at`, and `reason`. Every evidence item requires a valid REGISTERED attestation.
- **Policy**: `retentionDays` maps evidence classifications to positive integer retention periods.

## Blocking controls
Missing or duplicate evidence/link identifiers, missing lineage targets, mismatched source digests, invalid evidence metadata, absent retention rules, expired retention without disposition, missing registration attestations, malformed access events, orphan access records, and unresolved supersession targets are reported as blockers.

## CLI
```sh
node scripts/phase227-governance-evidence-lineage-retention-audit.mjs --self-test
node scripts/phase227-governance-evidence-lineage-retention-audit.mjs --check --evidence data/evidence.json --links data/links.json --access data/access.json --policy data/policy.json --now 2027-01-01T00:00:00Z --out reports/phase227.json
```
All paths are confined to the repository. The report is informational and read-only; downstream governance must stop on any reported issue or register error.

## Verification boundary
A valid report establishes consistency of supplied attestations, not the authenticity or legal sufficiency of the underlying external evidence. Syntax checks, self-tests, and independent Muse review remain separate verification steps.
