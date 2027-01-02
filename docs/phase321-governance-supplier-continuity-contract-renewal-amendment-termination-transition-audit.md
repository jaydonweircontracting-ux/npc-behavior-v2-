# Phase 321 — Supplier Continuity Contract Renewal, Amendment, Termination and Transition Audit

## Purpose
Audit contract lifecycle governance across renewal decisions, amendments, termination authorization, transition execution, asset and record transfers, and residual obligations.

## Files and operating mode
- Script: scripts/phase321-governance-supplier-continuity-contract-renewal-amendment-termination-transition-audit.mjs
- Input: local UTF-8 JSON register.
- Output: JSON findings report.
- Read-only and offline; source data and runtime files are not modified.

## Input schema
Optional arrays (missing arrays are treated as empty):
- contracts: id, supplierId, owner, version, effectiveAt, optional expiresAt.
- amendments: id, contractId, changeSummary, proposedBy, proposedAt, effectiveAt, status, optional approvedBy and approvalEvidenceId.
- renewals: id, contractId, owner, decisionDueAt, decision (renew, renegotiate, expire, pending), optional decidedAt, newContractId and amendmentId.
- terminations: id, contractId, initiatedBy, noticeAt, effectiveAt, authorityReference, status, optional closureEvidenceId.
- transitions: id, contractId, owner, startAt, targetCompleteAt, status, optional completedAt and acceptanceEvidenceId.
- assets: id, contractId, description, destinationOwner, status, optional transferredAt and receiptEvidenceId.
- openObligations: id, contractId, owner, dueAt, status, optional closureEvidenceId.
- approvals: id, contractId, approver, approvedAt, evidenceId.

Dates must be parseable by JavaScript Date.parse. The exported evaluate(input, nowValue) accepts a fixed timestamp for deterministic checks; CLI execution defaults to the machine clock.

## Checks
1. Contract identity, supplier reference, owner, version and effective date.
2. Amendment scope, proposer, dates, approval identity and evidence.
3. Renewal decision ownership, deadline, validity and resulting contract/amendment reference.
4. Termination initiator, authority reference, notice chronology and closure evidence.
5. Transition ownership, schedule, completion and acceptance evidence.
6. Asset/record transfer destination, transfer date and receipt evidence.
7. Residual obligation ownership, due dates, overdue state and closure evidence.
8. Contract approval traceability.

## Usage
```sh
node scripts/phase321-governance-supplier-continuity-contract-renewal-amendment-termination-transition-audit.mjs --input lifecycle.json
node scripts/phase321-governance-supplier-continuity-contract-renewal-amendment-termination-transition-audit.mjs --input lifecycle.json --output lifecycle-audit.json
node scripts/phase321-governance-supplier-continuity-contract-renewal-amendment-termination-transition-audit.mjs --self-test
```

## Status and exit codes
- PASS: no findings.
- REVIEW: non-blocking findings exist.
- BLOCKED: one or more errors exist.
- Exit codes: 0 PASS, 1 REVIEW, 2 BLOCKED. Invalid invocation or malformed JSON raises an execution error.

## Assurance boundary
The audit checks only supplied register structure and programmed relationships. It does not interpret contract clauses, determine enforceability, provide legal advice, establish valid service of notices, or prove transition completeness. PASS is not a legal conclusion or certification.
