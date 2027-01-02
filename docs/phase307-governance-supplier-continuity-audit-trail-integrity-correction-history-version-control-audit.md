# Phase307 — Supplier Continuity Audit-Trail Integrity, Correction History and Version Control Audit

## Purpose
Inspect whether controlled supplier-continuity records have attributable audit events, traceable versions, governed corrections, and basic integrity evidence. This local audit is read-only and does not prove cryptographic authenticity or tamper resistance.

## Input register
UTF-8 JSON with optional arrays:
- `auditEvents`: `id`, `occurredAt`, `actor`, `action`, `targetRecordId`, `outcome`, `evidenceRef`, `privileged`, `authorizationRef`, `failed`, `failureDisposition`.
- `controlledRecords`: `id`, `owner`, `classification`, `currentVersionId`, `retentionRule`.
- `versions`: `id`, `recordId`, `versionLabel`, `createdAt`, `createdBy`, `changeSummary`, `integrityDigest`, `approved`, `approvalRef`.
- `corrections`: `id`, `recordId`, `priorVersionId`, `newVersionId`, `reason`, `requestedBy`, `requestedAt`, `approvedBy`, `approvedAt`, `backdated`, `backdatingRationale`, `auditEventId`.

All timestamps should be parseable ISO-8601 strings. References are checked against identifiers in the supplied register. Version digests are treated as evidence references only; the tool does not recompute them.

## Checks
- Audit event identity, timestamp, actor, action, target, outcome, evidence, privileged-action authorization, and failed-event disposition.
- Controlled record identity, owner, classification, current-version link, and retention reference.
- Version identity, record linkage, label, creation time, author, change summary, integrity reference, and approval evidence.
- Correction identity, record and version links, reason, request and approval trace, backdating rationale, and linked audit event.
- Existence of the declared current version.

## Run
```sh
node scripts/phase307-governance-supplier-continuity-audit-trail-integrity-correction-history-version-control-audit.mjs --input register.json
node scripts/phase307-governance-supplier-continuity-audit-trail-integrity-correction-history-version-control-audit.mjs --input register.json --output report.json
node scripts/phase307-governance-supplier-continuity-audit-trail-integrity-correction-history-version-control-audit.mjs --self-test
```

## Output and exit codes
JSON contains `schemaVersion`, `readOnly`, `mutated`, `status`, `issues`, and summary counts. `BLOCKED` indicates high-severity findings; `REVIEW` indicates medium/low findings without high-severity findings; `PASS` indicates no findings. Exit codes: 0 PASS, 1 REVIEW/BLOCKED, 2 invalid invocation.

## Assurance boundary
The audit inspects only the supplied snapshot. It does not query external repositories, validate identity providers, verify signatures or digests, establish immutable storage, determine legal retention compliance, or alter source records. Independent reviewers must validate the underlying systems and evidence.
