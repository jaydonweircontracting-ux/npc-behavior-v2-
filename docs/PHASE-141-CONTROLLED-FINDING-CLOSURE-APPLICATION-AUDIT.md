# Phase141 — Controlled Finding Closure Application and Post-Closure Integrity Audit

## Purpose
Independently audit an externally recorded application of the individually authorized finding closures from Phase140. This phase is an evidence verifier only; it does not perform closure operations.

## Inputs
- Clean Phase140 authorization report and its exact SHA-256.
- Application record bound to the Phase140 decision, chain, manifest, seal, authorization, policy, successor, closure authority, and independent witness.
- Exactly one applied record for every authorized finding, with an explicit OPEN → CLOSED transition and preserved source finding.
- Distinct before/after evidence references and SHA-256 hashes for each finding.
- Application timestamps after authorization and no more than seven days later.
- Independent post-closure verifier separate from closure authority, witness, remediation owners, and evidence verifiers.
- Explicit confirmation that only authorized finding states changed; no unrelated mutation, deletion, policy change, renewal, execution, production/runtime write, or hold release.

## Run
```bash
node --check scripts/phase141-controlled-finding-closure-application-audit.mjs
node scripts/phase141-controlled-finding-closure-application-audit.mjs --self-test
node scripts/phase141-controlled-finding-closure-application-audit.mjs --authorizationReport artifacts/phase140/finding-closure-authorization-report.json --application artifacts/phase141/finding-closure-application.json --out artifacts/phase141/finding-closure-application-report.json
```

## Outcomes and boundary
A clean result is `GOVERNANCE_RETENTION_FINDING_CLOSURE_APPLIED_AND_VERIFIED`; any mismatch blocks. This phase audits evidence and never applies closure itself. A PASS does not release the retention hold or authorize execution, renewal, deletion, or production/runtime mutation.
