# Phase210 — Governance Monitoring Evidence Continuity and Restore Audit

## Purpose
Verify that Phase209 monitoring and alert evidence remains complete, digest-bound, access-controlled, retained, and recoverable. This is a read-only continuity audit; it does not restore, delete, export, or modify evidence.

## Inputs
- Phase209 report: successful read-only monitoring/escalation result with no findings.
- Phase209 monitoring register: schedule and alert inventories.
- Continuity register: schema version 1, recent review, read-only attestations, exact Phase209 report digest, expected schedule/alert counts, unique retained records, expiry timestamps, custodians, and omission counters.
- Independently observed continuity evidence: presence, exact digest, immutable-source and completeness attestations, retention enforcement, recent restore test, restricted access, and access log.

Each continuity record must have a matching source, complete evidence, a future expiry, a named custodian, and a restore test within 90 days. Schedule and alert inventories must be represented. Unauthorized access, stale restore evidence, omissions, tampering, and mutation block the audit.

## Run
```bash
node --check scripts/phase210-governance-monitoring-continuity-audit.mjs
node scripts/phase210-governance-monitoring-continuity-audit.mjs --self-test
node scripts/phase210-governance-monitoring-continuity-audit.mjs --monitoringReport <phase209-report.json> --monitoringRegister <monitoring.json> --register <continuity.json> --observed <observed.json> --out <report.json>
```

The observed file contains a `records` object keyed by continuity record ID. The Phase209 report digest is computed from its exact input bytes.

## Negative controls
Self-tests cover digest tampering, stale restore tests, unauthorized access, omitted records, expired retention, and attempted source mutation.

## Authority boundary
Success is `GOVERNANCE_MONITORING_CONTINUITY_VERIFIED_READ_ONLY`; failures produce `GOVERNANCE_MONITORING_CONTINUITY_BLOCKED`. No restore, deletion, export, notification, production write, or runtime mutation is performed.
