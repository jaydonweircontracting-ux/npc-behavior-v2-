# Phase 351 — Supplier Continuity Evidence Assurance: Evidence Access Review, Privileged Access, and Revocation

## Purpose

Audit access-governance metadata for supplier-continuity evidence repositories. The checks cover accountable principals, resource and role identification, privileged-access justification and approval, expiry, stale-use indicators, independent recertification, and evidence that approved access changes were completed.

This is a read-only register audit. It does not query identity providers, inspect effective permissions, or revoke accounts.

## Inputs

JSON object with optional arrays:

- `accessGrants[]`: `id`, `principalId`, `resourceId`, `role`, `grantedBy`, `grantedAt`, `privileged`, `businessJustification`, `approvalRef`, `expiresAt`, `mfaRequired`, `active`, `lastUsedAt`, `revoked`, `revokedAt`.
- `accessReviews[]`: `id`, `reviewer`, `reviewerIsGrantOwner`, `reviewedAt`, `scope`, `outcome`, `grantIds[]`, `changeRef`.
- `accessChanges[]`: `id`, `grantId`, `action`, `requestedBy`, `approvedBy`, `completedAt`, `evidenceRef`.

Dates should be ISO-8601. References should resolve to authoritative approval, review, ticket or identity-system records.

## Checks

- Unique grant, review and change identifiers.
- Principal, resource, role, grantor and grant timestamp.
- Privileged-access justification, approval, expiry and MFA requirement.
- Expired privileged grants and active grants with recorded use older than 90 days.
- Revocation timestamp and independent access-review ownership.
- Review scope, outcome, grant coverage and unresolved grant references.
- Traceability from revoke decisions to completed changes and execution evidence.
- Consistency between revocation events and grant status.

## Run

```sh
node scripts/phase351-governance-supplier-continuity-evidence-assurance-evidence-access-review-privileged-access-revocation-audit.mjs --input register.json
node scripts/phase351-governance-supplier-continuity-evidence-assurance-evidence-access-review-privileged-access-revocation-audit.mjs --input register.json --output report.json
node scripts/phase351-governance-supplier-continuity-evidence-assurance-evidence-access-review-privileged-access-revocation-audit.mjs --self-test
```

## Results and exit codes

- `PASS`: no implemented metadata findings.
- `REVIEW`: completeness or stale-access follow-up is needed.
- `BLOCKED`: blocker exists, such as expired privileged access, absent approval, non-independent review, or unsubstantiated revocation.
- Exit code `0`: PASS; `1`: REVIEW; `2`: BLOCKED.

## Limitations

The 90-day stale-access signal is a review prompt, not a universal policy threshold. An absent or stale `lastUsedAt` value may reflect incomplete source data. Validate actual effective access, MFA enforcement, account disablement, and revocation propagation directly in approved identity and repository systems. A clean metadata report is not proof of least privilege.
