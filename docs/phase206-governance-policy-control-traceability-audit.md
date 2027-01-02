# Phase206 — Governance Policy-to-Control Traceability Audit

## Purpose
Audit whether every active policy requirement maps to an enforceable control, every active control has current policy authority, and the evidence and test records support that relationship.

## Inputs
- Policy register: schema version 1, policy ID/revision/effective date, active requirements, traceability edges, superseded and obsolete references, omission counters, and read-only attestations.
- Control register: schema version 1, revision, active controls, accountable owner, enforcement mechanism, evidence freshness limit, and omission counters.
- Evidence register: one record per control with reference, SHA-256, verification state, control ID, policy revision, and capture time.
- Test register: one executed passing test per control, tied to the same policy revision and evidence digest.

Traceability edges must refer to existing requirement and control IDs. Requirements without enforceable controls and controls without active policy authority are blocked. Evidence must be verified, digest-valid, revision-matched, and within its freshness window. Test evidence must match the control evidence digest. Superseded and obsolete references must be explicitly resolved or retired.

## Run
```bash
node --check scripts/phase206-governance-policy-control-traceability-audit.mjs
node scripts/phase206-governance-policy-control-traceability-audit.mjs --self-test
node scripts/phase206-governance-policy-control-traceability-audit.mjs --policy <policy.json> --controls <controls.json> --evidence <evidence.json> --tests <tests.json> --out <report.json>
```

All input and output paths must remain inside the repository. The self-test covers a valid traceability package and negative cases for missing mappings, unauthorized references, revision drift, evidence digest mismatch, failed tests, unresolved obsolete references, omissions, and mutation.

## Authority boundary
Success is `GOVERNANCE_POLICY_CONTROL_TRACEABILITY_VERIFIED_READ_ONLY`; any failed check returns `GOVERNANCE_POLICY_CONTROL_TRACEABILITY_BLOCKED`. This is an evidence audit only. It does not edit policy, controls, evidence, tests, production, or runtime state.
