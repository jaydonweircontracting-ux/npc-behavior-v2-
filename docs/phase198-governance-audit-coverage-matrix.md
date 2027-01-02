# Phase198 — Governance Audit Coverage and Negative-Control Matrix

## Purpose
Measure whether every declared governance control has an explicit negative test, and whether each negative test demonstrates the expected blocking behavior without crossing the read-only boundary.

## Input contract
Schema version 1 requires a unique matrix ID, a read-only attestation, and explicit false values for test execution, source mutation, and runtime mutation. Controls require unique IDs and descriptions. Negative tests require unique IDs, non-empty references to known controls, expected and observed outcomes of BLOCKED, a passed assertion, and explicit false values for source mutation, writes, and notifications.

Every declared control must be covered by at least one negative test. Duplicate coverage references are rejected. This matrix audits declarations and reported test evidence; it does not execute the tests.

## Run
```bash
node --check scripts/phase198-governance-audit-coverage-matrix.mjs
node scripts/phase198-governance-audit-coverage-matrix.mjs --self-test
node scripts/phase198-governance-audit-coverage-matrix.mjs --matrix <coverage-matrix.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover a valid matrix, uncovered controls, duplicate test IDs, unknown control references, failed blocking outcomes, and attempted writes.

## Authority boundary
Success is `GOVERNANCE_AUDIT_COVERAGE_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_AUDIT_COVERAGE_BLOCKED`. The tool does not execute test cases, modify audit sources, send notifications, or write production/runtime state.
