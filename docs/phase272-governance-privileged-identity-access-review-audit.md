# Phase272 — Governance Privileged Identity, Access Review and Lifecycle Assurance Audit

## Purpose

Read-only review of a supplied identity and access evidence register. The audit covers identity lifecycle status, privileged access approvals and MFA, access-review cadence and independence, service-account ownership and credential rotation, privileged-session traceability, and exception expiry.

It does not connect to identity providers, revoke access, rotate credentials, or modify runtime/game files.

## Run

```sh
node scripts/phase272-governance-privileged-identity-access-review-audit.mjs --self-test
node scripts/phase272-governance-privileged-identity-access-review-audit.mjs --input <register.json>
node scripts/phase272-governance-privileged-identity-access-review-audit.mjs --input <register.json> --output <report.json>
```

Paths must remain within the repository root. Exit codes: 0 PASS, 1 completed audit with BLOCKED findings, 2 usage/path/parse error.

## Register structure

- `reviewCadenceDays` (optional; defaults to 90)
- `identities[]`: `id`, `status`, and `terminatedAt` for terminated identities
- `accessGrants[]`: `id`, `identityId`, `privileged`, `mfaEnforced`, `approvalRef`, `status`, optional `expiresAt`
- `accessReviews[]`: `id`, `identityId`, `reviewedAt`, `reviewer`, `identityOwner`, `outcome` (approved or revoked), and `revocationEvidenceRef` for revoked outcomes
- `serviceAccounts[]`: `id`, `owner`, `interactiveLogin`, `credentialRotatedAt`, optional `rotationCadenceDays` (defaults to 180)
- `privilegedSessions[]`: `id`, `actorId`, `startedAt`, `endedAt`, `auditEvidenceRef`
- `exceptions[]`: `id`, `owner`, `approver`, `reason`, `expiresAt`

All dates must be parseable date/time strings. Evidence references are register identifiers only; the script does not fetch evidence content.

## Checks and result semantics

The audit detects missing or duplicate identities/grants, grants tied to unknown identities, privileged grants without MFA or approval evidence, active grants for terminated identities, expired active grants, missing/overdue or non-independent access reviews, invalid review outcomes and absent revocation evidence, unowned or interactively accessible service accounts, missing/overdue credential rotation, privileged sessions with unknown actors, incomplete or invalid session chronology, missing session audit references, and incomplete/expired access exceptions.

Any critical or high-severity issue produces BLOCKED. PASS means only that the supplied records satisfy these programmed checks; it is not proof that source systems are complete, permissions are correctly configured, or evidence is authentic.

## Assurance boundary

Output includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, evaluation timestamp, record counts, severity counts, and stable issue codes. The self-test contains one clean fixture and one negative fixture; tests must be executed separately before claiming a test result. No production access review, identity-provider action, independent verification, or deployment is implied by the commit.
