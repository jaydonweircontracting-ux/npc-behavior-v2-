# Phase265 — Governance Access Recertification, Privileged Access and Segregation-of-Duties Audit

## Purpose

Read-only review of an access-grant register for recertification freshness, privileged-access safeguards, expiry and segregation-of-duties conflicts.

## Input

Provide a JSON object with an `accessGrants` array. Each grant supports:

- `grantId`, `principalId`, `resource`, `role`
- `enabled` (defaults to treated-as-enabled unless explicitly false)
- `grantedAt`, `lastReviewedAt`, `reviewDueDate`, `reviewerId`
- `privileged`, `approverId`, `mfaRequired`, `expiresAt`, `justification`

Optional `policy.conflictingRolePairs` is an array of two-role arrays. Optional `exceptions` contains exception records with `principalId`, `resource`, `roles`, `approvedBy`, `rationale` and `expiresAt`. Exceptions are accepted only when the approver differs from the principal and the exception is current.

## Run

```sh
node scripts/phase265-governance-access-recertification-privileged-access-audit.mjs --self-test
node scripts/phase265-governance-access-recertification-privileged-access-audit.mjs --input path/to/access-register.json
node scripts/phase265-governance-access-recertification-privileged-access-audit.mjs --input path/to/access-register.json --output path/to/access-audit.json
```

Input and output paths are confined to the repository root.

## Checks

- Missing and duplicate grant IDs and incomplete grant scope.
- Missing or overdue access reviews and invalid review chronology.
- Enabled grants past expiry.
- Self-review and privileged grants without distinct approvers.
- Privileged grants without required MFA, expiry or business justification.
- Conflicting role pairs assigned concurrently to the same principal/resource.
- Missing, unapproved or expired segregation-of-duties exceptions.

## Results

Output includes `schemaVersion: 1`, `readOnly: true`, `mutated: false`, status, counts and issue details.

- `PASS`: no findings.
- `REVIEW`: findings exist but none are high or critical.
- `BLOCKED`: at least one high or critical finding.
- Exit `0`: PASS or REVIEW; `1`: BLOCKED; `2`: invalid invocation, input or path.

## Assurance boundary

This evaluator checks only supplied register data and configured conflicting-role pairs. It does not query identity providers, prove that access is effective, validate approver delegation, assess compensating controls beyond the supplied exception fields, or revoke access. Confirm policy, role matrices, source-system exports and exceptions with accountable security and control owners. No permissions are changed.
