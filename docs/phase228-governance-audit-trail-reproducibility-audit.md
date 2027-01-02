# Phase228 — Governance Assurance Audit Trail Completeness and Decision Reproducibility

## Purpose
A read-only audit of decision attribution, input/output lineage, event trace completeness, and reproducibility attestations. It does not issue or alter governance decisions.

## Registers
Each JSON register must declare `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Decisions**: `items[]` with unique `decisionId`, decision value (APPROVE/REJECT/BLOCK/DEFER), `actorId`, `decidedAt`, authority reference/digest, subject reference/digest, policy reference/digest, evaluator version/reference/digest, output reference/digest, and `inputArtifactIds[]`. Optional replay record includes status, output digest, replay actor, and timestamp.
- **Events**: `items[]` with unique `eventId`, `decisionId`, `eventType`, actor, timestamp, event reference/digest, and output digest. Each decision requires a matching DECISION_RECORDED event.
- **Artifacts**: `items[]` with unique `artifactId`, reference, digest, and creation timestamp.
- **Policy**: `requireReplay: true` requires a MATCH replay record for every decision.

## Blocking conditions
Invalid or duplicate IDs, missing actor/time/authority, incomplete subject or policy lineage, absent evaluator/output metadata, missing input artifacts, invalid audit events, absent decision-recorded attestation, orphan events, invalid artifact metadata, and replay mismatch or omission are blockers.

## CLI
```sh
node scripts/phase228-governance-audit-trail-reproducibility-audit.mjs --self-test
node scripts/phase228-governance-audit-trail-reproducibility-audit.mjs --check --decisions data/decisions.json --events data/events.json --artifacts data/artifacts.json --policy data/policy.json --out reports/phase228.json
```
Paths are restricted to the repository. The report is read-only and downstream governance must stop on any issue or register error.

## Verification boundary
Matching digests and replay attestations establish consistency of supplied records, not independent proof of the original actor identity or execution environment. Syntax, self-test, and independent review remain separate gates.
