# Phase105 — Handoff Package Custody Chain and Witness Independence Audit

## Purpose
Audit custody continuity for the exact package accepted by Phase104. The audit verifies a chronological, hash-chained sequence of transfers and keeps custody actors separate from the operator, recovery owner, final approver and independent witness. It is read-only and never invokes recovery.

## Inputs
- Phase104 report with `RECOVERY_HANDOFF_PACKAGE_VERIFIED`, including its package SHA-256, package ID and role identities.
- Custody log bound to the exact Phase104 report hash and package hash.
- At least two ordered custody events. Each event contains a unique ID, one-based sequence, from/to custodians, transfer action, timestamp, package SHA-256, previous-event SHA-256 and event SHA-256.
- Event digest is SHA-256 of canonical JSON for the event object with `eventSha256` omitted; object keys are sorted recursively.
- Log declares event count, initial/final custodian and explicit no-execution/no-mutation flags.

## Acceptance
- Phase104 report is clean and explicitly audit-only.
- Log binds to the exact Phase104 report and package.
- Event IDs are unique; sequence is contiguous; transfers form a continuous chain from initial to final custodian.
- Every event binds to the same package hash, has a valid canonical digest chain, and has a strictly increasing, non-future timestamp.
- Custodians are distinct from the operator, recovery owner, final approver and independent witness.
- Execution, archive mutation, production writes and runtime mutation remain false.

## Run
```bash
node --check scripts/phase105-handoff-custody-audit.mjs
node scripts/phase105-handoff-custody-audit.mjs --self-test
node scripts/phase105-handoff-custody-audit.mjs --phase104 artifacts/phase104/package-verification-report.json --custody artifacts/phase105/custody-log.json --out artifacts/phase105/custody-audit-report.json
```

## Boundary
Outputs `RECOVERY_HANDOFF_CUSTODY_AUDIT_PASSED` or `RECOVERY_HANDOFF_CUSTODY_AUDIT_BLOCKED`. A passed report verifies the supplied custody log and its chain; it does not independently prove physical possession or retrieve package artifacts. No production, archive or runtime changes occur.
