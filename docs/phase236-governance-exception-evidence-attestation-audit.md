# Phase236 — Exception Evidence Completeness, Integrity and Independent Attestation Audit

## Purpose

Provide a read-only assurance audit for the evidence supporting governance exceptions. The audit checks evidence coverage, source references, capture timestamps, SHA-256 integrity, and independent attestations. It does not create, approve, alter, or revoke exceptions or evidence.

## Inputs

All three JSON registers use `schemaVersion: 1`, `missingCount: 0`, and `mutated: false`.

- **Evidence register:** `records[]` with `id`, `exceptionId`, `type`, `sourceRef`, `capturedAt`, `sha256`, optional `payload`, and optional `attestation`.
- **Exception register:** `records[]` with `id`, `status`, `ownerId`, `requesterId`, and `approverId`.
- **Policy register:** `rules.requiredEvidenceTypes`, `requirePayload`, `requireIndependentAttestation`, `requireEvidenceForActiveExceptions`, `requireFreshEvidence`, and `maxEvidenceAgeDays`.

When payload verification is enabled, payload is a UTF-8 string and its SHA-256 must equal the recorded digest. An independent attestation must be approved, identify a signer distinct from the exception owner/requester/approver, bind to the exact evidence digest, and not predate evidence capture.

## Run

```sh
node scripts/phase236-governance-exception-evidence-attestation-audit.mjs --self-test
node scripts/phase236-governance-exception-evidence-attestation-audit.mjs --evidence governance/phase236-evidence.json --exceptions governance/phase236-exceptions.json --policy governance/phase236-policy.json --now 2027-01-01T12:00:00.000Z --out reports/phase236-audit.json
```

The CLI defaults are documented in the script. Exit code 0 means no blocking findings, 2 means audit findings block acceptance, and 1 means an input or execution error.

## Blocking conditions

Invalid input-register integrity, duplicate/missing identifiers, orphan evidence, missing required evidence types, absent source/type/timestamp, malformed or mismatched SHA-256, missing or dependent attestation, attestation digest mismatch, invalid attestation time, stale evidence under policy, and active exceptions without required evidence.

## Output and limits

The JSON report includes phase identifier, PASS/BLOCKED status, read-only declaration, input integrity summary, counts, findings, and a deterministic digest of the findings. A digest confirms consistency of the report payload; it is not a digital signature or proof that an external source is authentic. The audit does not fetch source references, verify signer identity against an identity provider, or replace human/legal approval.

## Verification record

This artifact is a governance utility and documentation only. Record syntax checks, self-test results, independent review, and deployment separately; a commit alone does not establish those results.
