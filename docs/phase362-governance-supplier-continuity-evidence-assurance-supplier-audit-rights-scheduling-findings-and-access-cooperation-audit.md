# Phase 362 — Supplier Audit Rights, Scheduling, Findings, and Access Cooperation

## Purpose
Audit the completeness of supplier audit-right records, audit scheduling and notice metadata, access/cooperation tracking, escalation of obstruction, and findings disposition. This is a read-only register audit.

## Input schema
JSON object fields:
- `suppliers[]`: `id`, `owner`.
- `contracts[]`: `id`, `supplierId`, `auditRight`, `auditScope`, `noticePeriod`, `accessObligations`, `remedy`, `auditRightReference`, `expiresAt`.
- `audits[]`: `id`, `supplierId`, `contractId`, `owner`, `scope`, `plannedAt`, `noticeSentAt`, `accessRequired`, `accessConfirmed`, `accessDenied`, `obstructed`, `escalationOwner`, `escalationReference`, `status`, `reportReference`, `findingsRecorded`.
- `findings[]`: `id`, `auditId`, `owner`, `dueAt`, `status`, `closureEvidence`, `riskOwner`, `acceptanceExpiresAt`.

Dates should be ISO-8601 strings.

## Checks
1. Supplier and contract identity references resolve.
2. Audit rights, scope, notice period, access/cooperation obligations, remedies, and supporting contract references are recorded.
3. Expired contracts are flagged for confirmation of enforceable rights.
4. Audits have owners, scopes, planned dates and notice records.
5. Required supplier access is confirmed; denied or obstructed access has an escalation owner and reference.
6. Completed audits have a report reference and explicit findings disposition.
7. Findings have unique IDs, audit linkage, owners and due dates; overdue open findings block; closure and risk acceptance metadata are checked.

## Usage
```sh
node scripts/phase362-governance-supplier-continuity-evidence-assurance-supplier-audit-rights-scheduling-findings-and-access-cooperation-audit.mjs --self-test
node scripts/phase362-governance-supplier-continuity-evidence-assurance-supplier-audit-rights-scheduling-findings-and-access-cooperation-audit.mjs --input supplier-audit-register.json --output supplier-audit-audit.json
```

## Status and exit codes
- `PASS`: no metadata issues.
- `REVIEW`: gaps requiring human review.
- `BLOCKED`: blockers such as unresolved supplier/contract identity, expired contract, unresolved access obstruction, or overdue open findings.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED.

## Limitations
The audit does not interpret contract language, establish legal enforceability, contact suppliers, verify notice delivery, inspect actual audit reports, or prove that access was genuinely provided. It trusts supplied register fields and references. Legal interpretation, contractual rights, and evidence authenticity require separate review. A PASS is not a legal opinion or assurance conclusion.
