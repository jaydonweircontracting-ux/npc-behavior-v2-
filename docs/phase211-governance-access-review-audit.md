# Phase211 — Governance Access Review and Least-Privilege Audit

## Purpose
Verify that access grants have an approved business justification, bounded scope and lifetime, least-privilege permissions, current periodic review, and enforceable expiry or revocation.

## Inputs
- Access register: schema version 1, review ID/time, read-only attestation, unique grants, principal/resource/role, permission list, grant/expiry dates, maximum duration, justification, independent approver and approval reference/digest, least-privilege attestation, last review date/interval, status, and omission counters.
- Observed evidence: verified approval digest, permission-set comparison, excess permission count, access-disable evidence, and independent periodic reviewer.

Approvers must differ from the principal. Grants must have nonempty unique permissions and remain within their declared maximum duration. Expired or revoked grants require proof that access is disabled. Reviews must be within their interval and performed by someone other than the principal. Omitted grants/principals, unverified approvals, excess permissions, and mutation are blocked.

## Run
```bash
node --check scripts/phase211-governance-access-review-audit.mjs
node scripts/phase211-governance-access-review-audit.mjs --self-test
node scripts/phase211-governance-access-review-audit.mjs --access <access.json> --observed <observed.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid access, self-approval, excess permissions, expired access not disabled, stale review, omissions, and mutation.

## Authority boundary
Success is `GOVERNANCE_ACCESS_REVIEW_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_ACCESS_REVIEW_BLOCKED`. The audit does not grant, revoke, or modify access and does not write to production or runtime state.
