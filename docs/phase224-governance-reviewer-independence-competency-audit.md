# Phase224 — Governance Reviewer Independence and Competency Audit

## Purpose
Verify assurance reviewers are active, appropriately qualified, current in their competency evidence, free of declared conflicts for the assigned subject, independently authorized, and subject to rotation safeguards where required.

## Inputs
- Reviewer register: unique reviewer ID, name, active status, qualification set, training evidence references/digests/timestamps, competency validation timestamp, and competency evidence reference/digest.
- Assignment register: unique assignment ID, reviewer and policy references, review domain, subject owner/reference/digest, conflict-of-interest check and evidence, authorization reference/digest/expiry, review completion evidence, and rotation details where required.
- Competency policy register: unique policy ID, review domain, required qualifications, positive competency refresh interval in days, and SHA-256 policy digest.
- All registers require schema version 1, zero missing count, and explicit read-only attestation.

## Run
```bash
node --check scripts/phase224-governance-reviewer-independence-competency-audit.mjs
node scripts/phase224-governance-reviewer-independence-competency-audit.mjs --self-test
node scripts/phase224-governance-reviewer-independence-competency-audit.mjs --reviewers <reviewers.json> --assignments <assignments.json> --competency-policy <policy.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid review, reviewer self-review, missing qualification, stale competency, expired authorization, missing independence proof, and failed rotation.

## Authority boundary
This audit is read-only. It does not appoint reviewers, grant authority, certify training, or alter assurance outcomes. Success is `GOVERNANCE_ASSURANCE_REVIEWER_INDEPENDENCE_COMPETENCY_VERIFIED_READ_ONLY`; failures are blocked.
