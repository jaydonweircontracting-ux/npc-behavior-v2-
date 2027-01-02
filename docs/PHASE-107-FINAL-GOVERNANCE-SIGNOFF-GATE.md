# Phase107 — Independent Readiness Attestation and Final Governance Sign-off Gate

## Purpose
Require a distinct governance reviewer to attest to the exact Phase106 readiness report, review all known risks, and explicitly accept the evidence limitations. The gate is audit-only and grants no recovery execution authority.

## Inputs
- Phase106 report with `RECOVERY_HANDOFF_RELEASE_READINESS_AUDIT_READY`, clean findings and all execution/mutation flags false.
- Governance attestation bound to the exact Phase106 report SHA-256, package ID, receipt ID and custody log ID.
- Six separately named identities: reviewer, operator, recovery owner, final approver, witness and final custodian. All must be non-empty and pairwise distinct.
- Explicit decision `ACCEPT_HANDOFF_GOVERNANCE_EVIDENCE` and scope `PHASE106_FINAL_GOVERNANCE_REVIEW`.
- A non-empty risk register with unique IDs, explicit accepted dispositions, rationale and named owner for each risk.
- Approval timestamp and expiry; validity window must be current and no longer than 24 hours.
- Attestation SHA-256 over canonical JSON with `attestationSha256` omitted, plus a non-empty attestation ID and nonce of at least 16 characters.

## Run
```bash
node --check scripts/phase107-final-governance-signoff-gate.mjs
node scripts/phase107-final-governance-signoff-gate.mjs --self-test
node scripts/phase107-final-governance-signoff-gate.mjs --readiness artifacts/phase106/release-readiness-report.json --attestation artifacts/phase107/governance-attestation.json --out artifacts/phase107/governance-signoff-report.json
```

## Acceptance
A clean result requires exact report binding, role separation, complete risk acceptance, current approval, valid attestation digest and explicit no-execution/no-mutation flags.

## Boundary
Outputs `FINAL_GOVERNANCE_ATTESTATION_ACCEPTED` or `FINAL_GOVERNANCE_ATTESTATION_REJECTED`. Acceptance verifies the supplied governance evidence only. It is not a recovery release, execution authorization or production approval. A separate authorized human process remains necessary. No production, archive or runtime changes occur.
