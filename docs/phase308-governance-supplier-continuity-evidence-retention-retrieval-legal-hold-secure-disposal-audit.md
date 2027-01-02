# Phase308 — Supplier Continuity Evidence Retention, Retrieval, Legal Hold and Secure Disposal Audit

## Purpose
Inspect evidence-retention schedules, retrieval readiness, legal-hold scope and lifecycle, retention exceptions, and disposal authorization/verification. The audit is local and read-only; it does not provide legal advice or determine statutory retention periods.

## Input register
UTF-8 JSON with optional arrays:
- `evidenceRecords`: `id`, `owner`, `classification`, `storageLocator`, `retentionRule`, `retentionStart`, `retentionUntil`, `integrityReference`, `retrievalRequired`, `retrievalProcedure`.
- `legalHolds`: `id`, `evidenceRecordIds` (array), `authorityRef`, `issuedBy`, `issuedAt`, `status`, `reviewRequired`, `nextReviewAt`, `releasedBy`, `releasedAt`, `releaseAuthorityRef`.
- `retrievalTests`: `evidenceRecordId`, `testedAt`, `testedBy`, `result`, `remediationRef`, `retrievedArtifactRef`.
- `disposals`: `evidenceRecordId`, `disposedAt`, `authorizedBy`, `authorizationRef`, `method`, `verificationRef`, `verifiedBy`, `auditEventRef`.
- `retentionExceptions`: `id`, `evidenceRecordId`, `rationale`, `owner`, `reviewAt`, `status`, `closureEvidence`.

Dates should be parseable ISO-8601 strings. Evidence and hold links are checked against IDs in this register. Active holds block disposal of their scoped evidence. The audit flags disposal before the recorded retention end date.

## Checks
- Evidence identity, ownership, classification, storage locator, retention rule/window, integrity reference, and retrieval procedure.
- Legal-hold identity, scope, authority, issue trace, review scheduling, and complete release trace.
- Retrieval test linkage, date, tester, result, failed-test remediation, and retrieved artifact reference.
- Disposal linkage, timing, authorization, method, independent verification, audit trail, and active-hold conflict.
- Retention-exception linkage, rationale, owner, review/expiry, overdue status, and closure evidence.

## Run
```sh
node scripts/phase308-governance-supplier-continuity-evidence-retention-retrieval-legal-hold-secure-disposal-audit.mjs --input register.json
node scripts/phase308-governance-supplier-continuity-evidence-retention-retrieval-legal-hold-secure-disposal-audit.mjs --input register.json --output report.json
node scripts/phase308-governance-supplier-continuity-evidence-retention-retrieval-legal-hold-secure-disposal-audit.mjs --self-test
```

## Output and exit codes
JSON contains `schemaVersion`, `readOnly`, `mutated`, `status`, `issues`, and summary counts. `BLOCKED` indicates high-severity findings; `REVIEW` indicates medium/low findings without high-severity findings; `PASS` indicates no findings. Exit codes: 0 PASS, 1 REVIEW/BLOCKED, 2 invalid invocation.

## Assurance boundary
The script checks only the supplied snapshot and its internal references. It does not determine applicable retention law, validate legal-hold authority, inspect storage systems, perform retrieval or deletion, prove disposal irreversibility, or modify records. Legal, privacy, records-management, and system owners must validate policy and underlying evidence.
