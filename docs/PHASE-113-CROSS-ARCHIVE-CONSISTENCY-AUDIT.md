# Phase113 — Independent Evidence Sampling and Cross-Archive Consistency

## Purpose
Reconcile retained archive copies against the actual-byte hashes certified by Phase112. Validate copy bytes, source provenance, retention metadata, and independent archive-group coverage without modifying archive or runtime artifacts.

## Inputs
- Clean Phase112 report with every source artifact verified and exact actual SHA-256/byte-size values.
- Cross-archive plan bound to the exact Phase112 report bytes.
- At least two archive copies per source artifact, located in distinct archive groups.
- Unique archive IDs and repository-relative copy paths, provenance binding, immutable declarations, and current retention metadata.

## Validation
- Recompute and bind the Phase112 report hash.
- Resolve copy paths inside the repository root and reject symlink escapes.
- Re-read each copy and compare actual SHA-256 and byte size to Phase112 verified source bytes. The filesystem realpath resolver is injectable for isolated fixtures; production defaults to fs.realpath and still rejects symlink escapes.
- Require two or more distinct archive groups for every source artifact.
- Verify provenance, retention class, immutability, and retained/expiry timestamps.
- Reject missing, duplicate, stale, corrupt, conflicting copies, symlink escapes, and mutation/production/runtime authority requests. Self-tests inject both realpath and byte readers, including a simulated realpath escape.

## Run
```bash
node --check scripts/phase113-cross-archive-consistency-audit.mjs
node scripts/phase113-cross-archive-consistency-audit.mjs --self-test
node scripts/phase113-cross-archive-consistency-audit.mjs --byteReport artifacts/phase112/byte-verification-report.json --plan artifacts/phase113/cross-archive-plan.json --out artifacts/phase113/cross-archive-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_CROSS_ARCHIVE_CONSISTENCY_VERIFIED` or `GOVERNANCE_CROSS_ARCHIVE_CONSISTENCY_BLOCKED`. A verified report establishes byte agreement for supplied copies at audit time and declared archive-group separation; it does not prove geographic separation, provider independence, future durability, or legal compliance. Read-only; no recovery, archive mutation, production write, or runtime execution authority.
