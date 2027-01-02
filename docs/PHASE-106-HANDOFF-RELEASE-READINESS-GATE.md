# Phase106 — Custody Audit Evidence Reconciliation and Handoff Release Readiness Gate

## Purpose
Reconcile the Phase104 package-integrity report and Phase105 custody-chain audit into one explicit readiness result. The gate is read-only: it does not release, authorize, invoke or execute recovery.

## Inputs
- Phase104 report with `RECOVERY_HANDOFF_PACKAGE_VERIFIED`.
- Phase105 report with `RECOVERY_HANDOFF_CUSTODY_AUDIT_PASSED`.
- Exact byte hashes are calculated from both input report files by the gate.

## Acceptance
- Both upstream reports have clean findings and zero failed checks.
- Phase104 confirms at least four verified artifacts and retains audit-only/no-mutation authority flags.
- Phase105 confirms at least two custody events, three distinct custodians, and retains audit-only/no-mutation authority flags.
- Phase105's `sourceHashes.phase104Sha256` equals the actual SHA-256 of the supplied Phase104 report.
- Package SHA-256 and package ID agree across both reports.
- Required source hash provenance fields are valid SHA-256 values.
- Witness, receipt, log and final custodian identity references are present.
- All execution, archive mutation, production write and runtime mutation flags remain false.

## Run
```bash
node --check scripts/phase106-handoff-release-readiness-gate.mjs
node scripts/phase106-handoff-release-readiness-gate.mjs --self-test
node scripts/phase106-handoff-release-readiness-gate.mjs --phase104 artifacts/phase104/package-verification-report.json --custody artifacts/phase105/custody-audit-report.json --out artifacts/phase106/release-readiness-report.json
```

## Boundary
Outputs `RECOVERY_HANDOFF_RELEASE_READINESS_AUDIT_READY` or `RECOVERY_HANDOFF_RELEASE_READINESS_BLOCKED`. A ready result means only that the supplied evidence reconciles. It is not a recovery release, execution authorization or production approval. No production, archive or runtime changes occur.
