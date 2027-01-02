# Phase219 — Governance Control Capacity and Coverage Audit

## Purpose
Verify critical governance controls have accountable ownership, sufficient qualified primary and backup capacity, independently reviewed assignments, and current capacity evidence.

## Inputs
- Control inventory: schema version 1, unique control IDs, name, criticality, required skill, minimum qualified owners, accountable owner, requirement SHA-256 digest, zero missing count, and read-only attestation.
- Owner register: schema version 1, unique owner IDs, skill set, available capacity hours, active status, independently verified capacity evidence reference/digest, zero missing count, and read-only attestation.
- Coverage register: schema version 1, unique coverage IDs, control reference, coverage status, independent reviewer, assigned qualified owner IDs, coverage evidence reference/digest, zero missing count, and read-only attestation.

## Run
```bash
node --check scripts/phase219-governance-control-capacity-and-coverage-audit.mjs
node scripts/phase219-governance-control-capacity-and-coverage-audit.mjs --self-test
node scripts/phase219-governance-control-capacity-and-coverage-audit.mjs --controls <controls.json> --owners <owners.json> --coverage <coverage.json> --out <report.json>
```

All paths must remain inside the repository. Self-tests cover valid coverage, insufficient backup capacity, unqualified assignments, owner self-review, malformed digest, and unverified capacity.

## Authority boundary
This audit is read-only. It does not assign personnel, change capacity, approve coverage, or modify production/runtime state. Success is `GOVERNANCE_CONTROL_CAPACITY_COVERAGE_VERIFIED_READ_ONLY`; failures are blocked.
