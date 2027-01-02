# Phase275 — Security Exception Closure and Revocation Evidence Audit

## Purpose
Validate evidence that security exceptions are formally closed or revoked, including final status, accountable actor, reason, chronology, access disablement, and verification evidence.

## Input
A JSON object with:
- `exceptions`: records with unique `id`, `status`, and optional `approvedAt`.
- `closureRecords`: unique `id`, linked `exceptionId`, `closedAt`, `closedBy`, `closureReason`, and `evidenceRef`.
- `revocationRecords`: unique `id`, linked `exceptionId`, `revokedBy`, `revocationReason`, `accessDisabledAt`, `revokedAt`, and `verificationEvidenceRef`.

## Audit rules
- Closed exceptions must have a corresponding closure record.
- Revoked exceptions must have a corresponding revocation record.
- Closure and revocation records must reference known exceptions and contain accountable actors, reasons, timestamps, and evidence.
- When approval timestamps are supplied, closure/revocation must not predate approval.
- Access disablement must occur no later than the recorded revocation time.
- Closure evidence attached to a non-closed/non-revoked exception is reported as a warning.

## Run
```sh
node scripts/phase275-governance-security-closure-revocation.mjs --self-test
node scripts/phase275-governance-security-closure-revocation.mjs --input path/to/register.json
```

## Assurance boundary
This is a read-only structural and chronology audit. It does not revoke credentials, disable access, close tickets, contact owners, or verify the authenticity of evidence references. A passing result confirms only that supplied records meet these checks.
