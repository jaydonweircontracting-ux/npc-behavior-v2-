# Phase104 — Recovery Handoff Package Integrity and Independent Witness Verification

## Purpose
Verify that the recovery handoff package is complete, hash/size-consistent and bound to the accepted Phase103 handoff report. Verify a separate, time-limited witness attestation. This is read-only evidence evaluation and never invokes recovery.

## Inputs
- Phase103 report with `RECOVERY_HANDOFF_APPROVAL_READY`.
- Package manifest bound to the exact Phase103 report, receipt, request, archive, drill and target environment.
- Unique package artifacts with expected and observed SHA-256 hashes and byte sizes, verification evidence references and explicit successful hash/size checks.
- Required artifact roles: `approval-receipt`, `preflight-report`, `execution-authorization`, `runbook`; at least four artifacts total.
- Independent witness attestation bound to the exact package file hash and Phase103 report hash.

## Acceptance
- Every artifact role is unique, required roles are present, and expected/observed hashes and sizes match.
- Witness differs from operator, recovery owner and final approver.
- Witness decision/scope, package identity and all handoff identities match.
- Witness authorization is current and no longer than 24 hours.
- Package and witness explicitly prohibit execution, archive mutation, production writes and runtime mutation.

## Run
```bash
node --check scripts/phase104-recovery-handoff-package-verifier.mjs
node scripts/phase104-recovery-handoff-package-verifier.mjs --self-test
node scripts/phase104-recovery-handoff-package-verifier.mjs --phase103 artifacts/phase103/handoff-approval-report.json --package artifacts/phase104/handoff-package.json --witness artifacts/phase104/independent-witness.json --out artifacts/phase104/package-verification-report.json
```

## Boundary
Outputs `RECOVERY_HANDOFF_PACKAGE_VERIFIED` or `RECOVERY_HANDOFF_PACKAGE_REJECTED`. A verified report establishes consistency of supplied evidence only; it does not independently read or restore the referenced artifacts and does not authorize or execute recovery. No production, archive or runtime changes occur.
