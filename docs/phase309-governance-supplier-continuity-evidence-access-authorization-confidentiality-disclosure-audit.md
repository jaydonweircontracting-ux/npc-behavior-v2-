# Phase309 — Supplier Continuity Evidence Access Authorization, Confidentiality and Disclosure Audit

## Purpose
Inspect access grants, evidence access events, confidentiality handling, disclosure approvals, and periodic access reviews for supplier-continuity evidence. The audit is read-only and does not determine legal authority or independently authenticate identity and access systems.

## Input register
UTF-8 JSON with optional arrays:
- `evidenceRecords`: `id`, `classification`, `handlingRule`.
- `accessGrants`: `id`, `principal`, `evidenceRecordId`, `roleOrPurpose`, `approvedBy`, `approvalRef`, `grantedAt`, `expiresAt`, `status`, `leastPrivilegeReviewed`, `revokedBy`, `revokedAt`.
- `accessEvents`: `id`, `occurredAt`, `principal`, `evidenceRecordId`, `grantId`, `outcome`, `denialDisposition`.
- `disclosures`: `id`, `evidenceRecordId`, `recipient`, `purpose`, `authorityRef`, `approvedBy`, `disclosedAt`, `dataScope`, `secureTransferEvidence`, `crossBorder`, `crossBorderAssessmentRef`, `status`, `withdrawalEvidence`.
- `accessReviews`: `grantId`, `reviewedAt`, `reviewedBy`, `decision`, `revocationRef`.

Dates should be parseable ISO-8601 strings. Grant, access-event, disclosure, and review references are checked against identifiers in the supplied register. Recognized grant statuses include `active` and `revoked`; review decisions are recorded as supplied, with a `revoke` decision requiring a completion reference.

## Checks
- Evidence classification and handling-rule presence.
- Grant identity, principal, evidence scope, purpose, approval, grant/expiry dates, expired-active state, least-privilege review, and revocation trace.
- Access-event identity, timestamp, principal, evidence/grant linkage, principal/scope consistency, timing relative to grant and expiry/revocation, and denied-access disposition.
- Disclosure recipient, purpose, authority, approval, date, scope, secure-transfer evidence, cross-border assessment, and withdrawal evidence.
- Access-review linkage, reviewer, timestamp, decision, and revocation completion reference.

## Run
```sh
node scripts/phase309-governance-supplier-continuity-evidence-access-authorization-confidentiality-disclosure-audit.mjs --input register.json
node scripts/phase309-governance-supplier-continuity-evidence-access-authorization-confidentiality-disclosure-audit.mjs --input register.json --output report.json
node scripts/phase309-governance-supplier-continuity-evidence-access-authorization-confidentiality-disclosure-audit.mjs --self-test
```

## Output and exit codes
JSON contains `schemaVersion`, `readOnly`, `mutated`, `status`, `issues`, and summary counts. `BLOCKED` indicates high-severity findings; `REVIEW` indicates medium/low findings without high-severity findings; `PASS` indicates no findings. Exit codes: 0 PASS, 1 REVIEW/BLOCKED, 2 invalid invocation.

## Assurance boundary
The audit evaluates only the supplied snapshot. It does not query identity providers, inspect live access logs, verify approval signatures, determine privacy-law compliance, or change access rights. Human reviewers must confirm the underlying authorization, confidentiality requirements, transfer safeguards, and source evidence.
