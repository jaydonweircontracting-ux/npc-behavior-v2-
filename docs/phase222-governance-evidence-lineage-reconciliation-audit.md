# Phase222 — Governance Evidence Lineage and Cross-Register Reconciliation Audit

## Purpose
Reconcile source evidence, derived evidence, and independent approvals across three read-only registers. Verify parent references and content digests, custody attestations, derived transformations, approval binding, reviewer separation, freshness, completeness, and export restrictions.

## Inputs
- Source register: unique evidence IDs, system, record type, SHA-256 digest, owner, captured timestamp, immutable/read-only attestations, storage reference, zero missing count, no mutation, no export.
- Derived register: unique evidence IDs, valid parent ID and matching parent digest, transformation and operator, own SHA-256 digest, creation timestamp, immutable/read-only attestations, storage reference, zero missing count, no mutation, no export.
- Approval register: unique approval IDs, derived evidence ID, matching derived digest, approval digest/evidence reference, explicit approval, independent approver, timestamp within 180 days, zero missing count, no mutation, no export.

## Run
```bash
node --check scripts/phase222-governance-evidence-lineage-reconciliation-audit.mjs
node scripts/phase222-governance-evidence-lineage-reconciliation-audit.mjs --self-test
node scripts/phase222-governance-evidence-lineage-reconciliation-audit.mjs --sources <sources.json> --derived <derived.json> --approvals <approvals.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover missing parents, digest mismatches, self-approval, stale approval, duplicate IDs, and register mutation.

## Authority boundary
Read-only evidence assessment only. No register edits, exports, approvals, production writes, external calls, or runtime mutation occur. Success is `GOVERNANCE_EVIDENCE_LINEAGE_RECONCILED_READ_ONLY`; failures are blocked.
