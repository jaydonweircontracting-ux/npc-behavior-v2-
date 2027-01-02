# Phase118 — Retention Continuity Checkpoint

## Purpose
Create a time-bounded, independently reviewed checkpoint over the Phase117 continuity report. This records that retention obligations and byte-evidence continuity remain acknowledged; it is not a recovery approval or an authorization to alter archives.

## Validation
- Exact SHA-256 binding to a clean Phase117 continuity report.
- Repetition of all four Phase117 source hashes: Phase116 closure, Phase111 retention report, retention manifest, and Phase112 byte report.
- Distinct retention-custodian and independent-auditor approvers, with explicit independence and source-hash review attestations.
- Current checkpoint approval/expiry window of no more than 30 days.
- Explicit acceptance of retention obligations and acknowledgement of residual risks.
- Explicitly false recovery, execution, archive mutation, production-write, and runtime-mutation permissions.

## Run
```bash
node --check scripts/phase118-retention-continuity-checkpoint.mjs
node scripts/phase118-retention-continuity-checkpoint.mjs --self-test
node scripts/phase118-retention-continuity-checkpoint.mjs --continuityReport artifacts/phase117/continuity-report.json --checkpoint artifacts/phase118/checkpoint.json --out artifacts/phase118/checkpoint-report.json
```

## Outcomes and boundary
Outputs `GOVERNANCE_RETENTION_CONTINUITY_CHECKPOINT_ACCEPTED` or `GOVERNANCE_RETENTION_CONTINUITY_CHECKPOINT_BLOCKED`. Acceptance verifies the supplied checkpoint record against Phase117 hashes and policy claims; it does not prove the approvers' real-world identity, external archive durability, legal compliance, or future recoverability. Audit-only and read-only.
