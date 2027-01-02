# Phase108 — Governance Attestation Revocation, Expiry and Replay-Resistance Audit

## Purpose
Check that the Phase107 governance attestation remains current, has not been revoked or superseded, and is represented in a complete replay-control registry. Read-only audit; no authority is granted.

## Inputs
- Phase107 report with `FINAL_GOVERNANCE_ATTESTATION_ACCEPTED`, including attestation ID, nonce, expiry, package ID and attestation source hash.
- Control register bound to the exact Phase107 report file hash, attestation file hash, attestation ID and package ID.
- Ordered control events with unique IDs, supported event types, timestamps, actor, reason and attestation hash.
- Complete replay registry containing unique used nonces and attestation hashes, including this attestation's nonce and hash.
- Explicit false execution and mutation flags.

## Acceptance
- Phase107 report is clean and retains audit-only safety flags.
- Register references the exact Phase107 report bytes and attestation hash.
- Control events are unique, chronological and non-future dated.
- Latest event for this attestation is `ISSUED`; no `REVOKED` or `SUPERSEDED` event exists.
- Phase107 expiry is still in the future.
- Replay registry is declared complete and includes the exact nonce and attestation hash.
- Execution, archive mutation, production writes and runtime mutation remain false.

## Run
```bash
node --check scripts/phase108-governance-attestation-control-audit.mjs
node scripts/phase108-governance-attestation-control-audit.mjs --self-test
node scripts/phase108-governance-attestation-control-audit.mjs --phase107 artifacts/phase107/governance-signoff-report.json --register artifacts/phase108/attestation-control-register.json --out artifacts/phase108/attestation-control-report.json
```

## Boundary
Outputs `GOVERNANCE_ATTESTATION_CURRENT_AND_UNREVOKED` or `GOVERNANCE_ATTESTATION_CONTROL_BLOCKED`. A clean result verifies only the supplied control register. It does not provide cryptographic identity proof, independent registry completeness proof, recovery release or execution authorization. No production, archive or runtime changes occur.
