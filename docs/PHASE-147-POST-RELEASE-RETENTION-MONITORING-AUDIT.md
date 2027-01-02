# Phase147 — Post-Release Retention Monitoring Window Audit

## Purpose
Independently verify a bounded post-release monitoring window after Phase146 closure. Confirm that every retained evidence item remains present, readable, and hash-identical; no incidents or policy drift occurred; and monitoring was performed by a fresh independent reviewer. This is a read-only audit.

## Inputs
- Clean Phase146 closure report and its exact SHA-256.
- Matching closure, application, decision, chain, manifest, and seal identifiers.
- Completed monitoring window with start/end timestamps no more than 31 days old.
- Complete evidence inventory and one present/readable/unchanged sample for every item, with exact SHA-256 matches.
- Empty incident list and explicit false integrity-drift, missing-evidence, hash-mismatch, retention-policy-drift, and access-anomaly flags.
- Independent POST_RELEASE_RETENTION_MONITOR identity distinct from the Phase146 final reviewer and release authority/witness.
- Explicit false mutation, execution, production-write, and runtime-mutation flags.

## Run
```bash
node --check scripts/phase147-post-release-retention-monitoring-audit.mjs
node scripts/phase147-post-release-retention-monitoring-audit.mjs --self-test
node scripts/phase147-post-release-retention-monitoring-audit.mjs --closureReport artifacts/phase146/post-release-chain-closure-report.json --monitoring artifacts/phase147/retention-monitoring.json --out artifacts/phase147/retention-monitoring-report.json
```

## Fail-Closed Conditions
The audit blocks on an unbound or non-clean Phase146 report, incomplete or out-of-window monitoring, identity mismatch, missing/duplicate evidence samples, any hash drift, any incident or integrity/policy/access anomaly, reviewer overlap, or any mutation/execution flag.

## Boundary
A passing report verifies only the supplied monitoring evidence. It does not certify external systems beyond the supplied evidence, modify or delete retained records, change retention policy, renew retention, execute workloads, write production state, or mutate game/runtime files.
