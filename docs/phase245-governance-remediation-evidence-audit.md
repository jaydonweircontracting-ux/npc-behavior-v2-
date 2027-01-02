# Phase245 — Governance Remediation Evidence Sufficiency, Traceability and Acceptance Criteria Audit

## Purpose
Read-only audit of closure evidence coverage and traceability against registered remediation acceptance criteria.

## Input registers
Each register requires `schemaVersion: 1`, `missingCount: 0`, `mutated: false`, and `records[]`.
- Remediations: `id`, `status`, `closedAt`, optional `requiredCriterionIds`.
- Evidence: `id`, `remediationId`, `criterionId`, `sourceRef`, 64-character hexadecimal `sha256`, `capturedAt`, `capturedBy`, `result`; optional `integrityVerified`.
- Criteria: `id`, `description`.
- Policy: `requiredCriterionIds`, `requireIntegrityVerification`, `requireEvidenceAfterCompletion`.

For each closed remediation, required criteria must be registered and have linked PASS evidence. The audit checks references, digest shape, capture metadata, integrity assertion, and closure chronology.

## Run
```sh
node scripts/phase245-governance-remediation-evidence-audit.mjs --self-test
node scripts/phase245-governance-remediation-evidence-audit.mjs --remediations governance/phase245-remediations.json --evidence governance/phase245-evidence.json --criteria governance/phase245-criteria.json --policy governance/phase245-policy.json --now 2027-01-01T12:00:00Z --out reports/phase245-audit.json
```
Exit codes: 0 no blockers, 2 blocked audit, 1 input/execution error. Paths restricted to repository.

## Assurance boundary
A digest-format check does not recompute or authenticate external content. This utility does not execute acceptance tests or approve closure. Validate evidence authenticity and separately run syntax checks, self-tests, independent review, and deployment.
