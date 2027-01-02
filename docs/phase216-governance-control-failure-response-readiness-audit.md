# Phase216 — Governance Control Failure Detection and Response Readiness Audit

## Purpose
Verify that governance controls have explicit failure profiles and measurable detection objectives; failures are detected within their approved service levels; detection evidence is independently verified; every detected failure has a complete containment and recovery record; and residual risk is explicitly authorized.

## Inputs
- Control inventory: schema version 1, unique control IDs, accountable owner, failure mode, severity, detection method, maximum detection minutes, and numeric zero missing count.
- Detection register: schema version 1, unique detection IDs, control reference, failure-start and detection timestamps, independent verifier, SHA-256 evidence digest, explicit false-negative state, and numeric zero missing count.
- Response register: schema version 1, unique response IDs, detection reference, acknowledgement/containment/recovery timestamps, incident owner, containment action, recovery evidence, independent reviewer, SHA-256 evidence digest, residual-risk acceptance authority, and numeric zero missing count.

## Run
```bash
node --check scripts/phase216-governance-control-failure-response-readiness-audit.mjs
node scripts/phase216-governance-control-failure-response-readiness-audit.mjs --self-test
node scripts/phase216-governance-control-failure-response-readiness-audit.mjs --controls <controls.json> --detections <detections.json> --response <response.json> --out <report.json>
```

All input and output paths must remain inside the repository. Self-tests cover valid evidence, detection-SLA breach, malformed digest, missing response, owner self-review, unauthorized residual risk, and incomplete inventory.

## Authority boundary
This audit is read-only. It does not change controls, acknowledge incidents, contain failures, recover services, authorize residual risk, or modify production/runtime state. Success is `GOVERNANCE_CONTROL_FAILURE_RESPONSE_READY_READ_ONLY`; failures are blocked.
