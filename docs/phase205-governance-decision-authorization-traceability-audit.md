# Phase205 — Governance Decision Authorization and Traceability Audit

## Purpose
Verify that governance decisions are traceable to current Phase204 independence evidence, bounded findings and controls, complete source evidence, distinct approval/review authority, and unexpired authorization. This is a read-only audit; it does not approve, execute, or implement decisions.

## Input contract
The decision register must be schema version 1, recently reviewed, and explicitly read-only. It binds the exact SHA-256 digests of the Phase204 independence report and review. The Phase204 report must be verified with no findings. The bound Phase204 review must itself be fresh, read-only, and free of mutation attestations. Its five decision roles must remain distinct, active, authorized, and conflict-free.

Every decision must have a unique ID, finding and control references, a bounded resource/action scope, complete immutable evidence bound by SHA-256, an owner, a separate approver, and a separate independent reviewer. Decisions must be AUTHORIZED or DENIED, timestamped, unexpired, and carry approval and independent-review references. Omitted decisions block the audit.

## Run
```bash
node --check scripts/phase205-governance-decision-authorization-traceability-audit.mjs
node scripts/phase205-governance-decision-authorization-traceability-audit.mjs --self-test
node scripts/phase205-governance-decision-authorization-traceability-audit.mjs --phase204Report <phase204-report.json> --phase204Review <phase204-review.json> --register <decision-register.json> --observed <observed-evidence.json> --out <report.json>
```

The observed-evidence file contains an `evidence` object keyed by each decision's `evidenceRef`, with independently observed SHA-256, immutable-source, completeness, truncation, and supersession facts. The audit computes the Phase204 report/review digests from their exact input bytes.

## Negative controls
Self-tests cover role overlap, a conflicted approver, evidence digest substitution, self-approval, expired authorization, omitted decisions, and attempted execution.

## Authority boundary
Success is `GOVERNANCE_DECISION_AUTHORIZATION_TRACEABILITY_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_DECISION_AUTHORIZATION_TRACEABILITY_BLOCKED`. No approval, decision execution, control change, production write, runtime mutation, or notification is performed.
