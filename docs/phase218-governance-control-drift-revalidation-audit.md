# Phase218 — Governance Control Drift and Continuous Revalidation Audit

## Purpose
Verify approved control baselines remain intact, configuration drift is declared and authorized, validation evidence remains within its revalidation interval, deviations are time-bounded, and restoration is independently verified.

## Inputs
- Control inventory: schema version 1, unique control IDs, owner, baseline reference and SHA-256 digest, positive revalidation interval, status, numeric zero missing count, and explicit read-only attestation.
- Observation register: schema version 1, unique observation IDs, control reference, observation/last-validation timestamps, observed configuration digest, evidence reference/digest, drift declaration, deviation authority/expiry where applicable, independent restoration proof, independent validator, validation result, and numeric zero missing count.
- Policy register: schema version 1, numeric zero missing count, and explicit read-only attestation.

## Run
```bash
node --check scripts/phase218-governance-control-drift-revalidation-audit.mjs
node scripts/phase218-governance-control-drift-revalidation-audit.mjs --self-test
node scripts/phase218-governance-control-drift-revalidation-audit.mjs --controls <controls.json> --observations <observations.json> --policy <policy.json> --out <report.json>
```

All input/output paths must remain inside the repository. Self-tests cover valid evidence, malformed digests, undeclared drift, overdue validation, owner self-validation, unauthorized deviations, unverified restoration, and missing observations.

## Authority boundary
This audit is read-only. It does not restore configurations, approve deviations, alter control baselines, or modify production/runtime state. Success is `GOVERNANCE_CONTROL_DRIFT_REVALIDATION_VERIFIED_READ_ONLY`; failures are blocked.
