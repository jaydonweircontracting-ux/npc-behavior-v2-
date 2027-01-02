# Phase 311 — Supplier Continuity Evidence Incident Response, Compromise Detection, Forensic Preservation and Chain-of-Custody Audit

## Purpose

Audit the completeness and traceability of supplier-continuity evidence security incidents, response actions, forensic artifacts, custody transfers and incident notifications. The evaluator is deterministic and read-only.

## Script

`scripts/phase311-governance-supplier-continuity-evidence-incident-response-compromise-forensic-chain-of-custody-audit.mjs`

## Input schema

A JSON object may contain these arrays:

- `securityAlerts`: `id`, `source`, `detectedAt`, `incidentId`, `severity`, `status`.
- `incidents`: `id`, `owner`, `severity`, `status`, `openedAt`, `scope`, `impactAssessmentReference`; resolved/closed records also require `closedAt` and `closureEvidenceReference`.
- `responseActions`: `id`, `incidentId`, `owner`, `action`, `performedAt`, `status`; completed actions require `evidenceReference`. Optional `dueAt` is checked for overdue open work.
- `forensicArtifacts`: `id`, `incidentId`, `evidenceId`, `source`, `collector`, `acquiredAt`, `integrityAlgorithm`, `integrityDigest`, `verifiedAt`, `integrityVerified`, `preservationLocation`, `writeProtected`.
- `custodyTransfers`: `id`, `artifactId`, `fromCustodian`, `toCustodian`, `transferredAt`, `purpose`, `authorizationReference`, `integrityCheckReference`.
- `notifications`: `id`, `incidentId`, `recipientRole`, `basis`, `sentAt`, `deliveryEvidenceReference`.

All timestamps must be parseable date/time strings. IDs are expected to be unique within each register.

## Checks

1. Alert provenance, classification and incident linkage.
2. Incident ownership, severity, status, opening time, scope and impact assessment; closure evidence for resolved incidents.
3. Response action ownership, incident linkage, timestamps, completion evidence and overdue follow-up.
4. Forensic acquisition provenance, collector, integrity algorithm/digest, verification timestamp, preservation location and write-protection assertion.
5. Artifact-to-incident and custody-transfer linkage, named custodians, transfer purpose, authorization and integrity-check references.
6. Notification recipient role, documented basis, send time and delivery evidence.
7. Incidents with no linked alert or response action.

## Usage

```sh
node scripts/phase311-governance-supplier-continuity-evidence-incident-response-compromise-forensic-chain-of-custody-audit.mjs --input register.json
node scripts/phase311-governance-supplier-continuity-evidence-incident-response-compromise-forensic-chain-of-custody-audit.mjs --input register.json --output phase311-report.json
node scripts/phase311-governance-supplier-continuity-evidence-incident-response-compromise-forensic-chain-of-custody-audit.mjs --self-test
```

## Result and exit codes

The report contains `schemaVersion`, `readOnly`, `mutated`, `status`, `issues` and summary counts.

- `PASS`: no findings.
- `REVIEW`: warnings only.
- `BLOCKED`: one or more errors.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED. Input or runtime failures may terminate with another non-zero process error.

## Assurance boundary

This checks the supplied register, not the underlying monitoring platform, incident facts, forensic media, cryptographic digest values, legal notification duties or operational response effectiveness. A digest recorded in a register is not independently recomputed. Custody assertions and delivery references require independent evidence review. The script makes no network calls and does not modify incidents, evidence, systems or controls.

## Execution record

Repository persistence is evidenced by the associated Git commit. Self-tests, external review, CI, deployment and operational incident exercises are separate activities and must not be inferred from a commit.
